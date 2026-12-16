-- ShelfLekha checked functions. The app reads and writes ONLY through these (tables have no policies).
-- Every function: security definer, empty search_path, checks the caller first, takes user and time from the login.
-- Refusals raise with a plain message the screen can show. Wrong PINs/codes return {"error": …} instead,
-- so the failed-try counter is committed (a raise would roll it back and the lockout would never trigger).

-- ================================================================ helpers (private, not callable through the API)

create or replace function private.session_id() returns uuid language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'session_id', '')::uuid
$$;

-- The caller's profile while active and their login session still exists (a logged-out phone is refused at once).
create or replace function private.me() returns public.profiles
language sql stable security definer set search_path = '' as $$
  select p.* from public.profiles p
  where p.id = auth.uid() and p.active
    and exists (select 1 from auth.sessions s where s.id = private.session_id() and s.user_id = p.id)
$$;

create or replace function private.user_() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare u public.profiles := private.me();
begin
  if u.id is null then raise exception 'Please log in again'; end if;
  return u;
end $$;

-- Owner on a device that passed the email code.
create or replace function private.owner_() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare u public.profiles := private.user_();
begin
  if u.role <> 'owner' then raise exception 'Only the owner can do this'; end if;
  if not exists (select 1 from private.verified_devices v where v.session_id = private.session_id() and v.user_id = u.id) then
    raise exception 'Verify this device with the email code first';
  end if;
  return u;
end $$;

create or replace function private.audit(p_user public.profiles, p_what text, p_kind text, p_bad boolean default false) returns void
language sql security definer set search_path = '' as $$
  insert into private.audit_log (user_id, who, what, kind, bad) values (p_user.id, coalesce(p_user.name, 'System'), p_what, p_kind, p_bad)
$$;

-- Tells every phone to reload (Realtime on public.shop_events). Carries no data.
create or replace function private.touch() returns void language sql security definer set search_path = '' as $$
  update public.shop_events set at = now() where id  -- one-row table; Supabase's API rejects UPDATE without WHERE
$$;

create or replace function private.device() returns text language sql stable set search_path = '' as $$
  select coalesce(left((current_setting('request.headers', true)::jsonb) ->> 'user-agent', 120), 'unknown device')
$$;

-- A whole number ≥ p_min from JSON, or a plain refusal.
create or replace function private.whole(p_v jsonb, p_what text, p_min int default 0) returns int
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(p_v) is distinct from 'number' or (p_v::text)::numeric <> trunc((p_v::text)::numeric) or (p_v::text)::numeric < p_min
     or (p_v::text)::numeric > 100000000 then
    raise exception '% must be a whole number of at least %', p_what, p_min;
  end if;
  return (p_v::text)::int;
end $$;

create or replace function private.check_int(p_v int, p_what text, p_min int default 0) returns int
language plpgsql immutable set search_path = '' as $$
begin
  if p_v is null or p_v < p_min then raise exception '% must be a whole number of at least %', p_what, p_min; end if;
  return p_v;
end $$;

create or replace function private.text_(p_v text, p_what text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  if p_v is null or trim(p_v) = '' then raise exception '% can''t be empty', p_what; end if;
  return trim(p_v);
end $$;

create or replace function private.phone_problem(p_phone text) returns text language sql immutable set search_path = '' as $$
  select case when p_phone is null or p_phone !~ '^[0-9]{10}$' then 'Enter a 10-digit mobile number'
              when p_phone !~ '^[6-9]' then 'Indian mobile numbers start with 6–9' end
$$;

create or replace function private.rupees(p int) returns text language sql immutable set search_path = '' as $$
  select '₹' || p::text
$$;

-- Checks and uses up an emailed code. Returns an error message, or null when the code is right.
create or replace function private.use_code(p_user uuid, p_purpose text, p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare c private.login_codes; v text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  select * into c from private.login_codes
   where user_id = p_user and purpose = p_purpose and used_at is null and expires_at > now()
   order by created_at desc limit 1 for update;
  if not found then return 'The code has expired. Send a new one.'; end if;
  if c.tries >= 5 then return 'Too many wrong tries. Send a new code.'; end if;
  if extensions.crypt(v, c.hash) <> c.hash then
    update private.login_codes set tries = tries + 1 where id = c.id;
    return 'That code is not right. Check the email and try again.';
  end if;
  update private.login_codes set used_at = now() where id = c.id;
  return null;
end $$;

-- ================================================================ JSON shapes (match src/contracts/models.ts)

create or replace function private.item_json(i public.items) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'name', i.name, 'categoryId', i.category_id, 'fits', to_jsonb(i.fits), 'location', i.location,
    'qty', i.qty, 'lowAt', i.low_at, 'price', i.price,
    'codes', coalesce((select jsonb_agg(jsonb_build_object('code', c.code, 'label', c.label, 'price', c.price, 'qty', c.qty) order by c.code)
                       from public.price_codes c where c.item_id = i.id), '[]'))
$$;

create or replace function private.udhar_balance(p_id uuid) returns int language sql stable security definer set search_path = '' as $$
  select u.amount - coalesce((select sum(p.amount) from public.udhar_payments p where p.udhar_id = u.id), 0)::int from public.udhar u where u.id = p_id
$$;

create or replace function private.customer_json(c public.customers) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'phone', c.phone, 'offersOk', c.offers_ok, 'createdAt', c.created_at,
    'udhar', coalesce((select sum(private.udhar_balance(u.id)) from public.udhar u where u.customer_id = c.id), 0))
$$;

create or replace function private.edits_json(p_target text, p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('old', e.old, 'new', e.new, 'reason', e.reason, 'by', p.name, 'ts', e.ts) order by e.ts desc), '[]')
  from public.price_edits e join public.profiles p on p.id = e.by where e.target = p_target and e.target_id = p_id
$$;

-- A bill; with costs only when p_owner (callers decide, after their own role check).
create or replace function private.sale_json(s public.sales, p_owner boolean) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'ts', s.ts, 'workerId', s.worker_id, 'workerName', w.name, 'customerId', s.customer_id,
    'customerName', c.name, 'pay', s.pay, 'advance', s.advance,
    'lines', (select jsonb_agg(jsonb_build_object('kind', l.kind, 'itemId', l.item_id, 'code', l.code, 'name', l.name, 'qty', l.qty, 'price', l.price)
                || case when p_owner then jsonb_build_object('cost', k.cost, 'min', k.min) else '{}' end order by l.pos)
              from public.sale_lines l join private.sale_line_costs k on k.line_id = l.id where l.sale_id = s.id))
  from public.profiles w left join public.customers c on c.id = s.customer_id where w.id = s.worker_id
$$;

create or replace function private.preorder_json(p public.preorders) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'customerId', c.id, 'customerName', c.name, 'customerPhone', c.phone, 'item', p.item, 'model', p.model,
    'total', p.total, 'advance', p.advance, 'status', p.status, 'createdAt', p.created_at, 'due', p.due, 'by', w.name,
    'edits', private.edits_json('preorder', p.id))
  from public.customers c, public.profiles w where c.id = p.customer_id and w.id = p.created_by
$$;

create or replace function private.udhar_json(u public.udhar) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', u.id, 'customerId', c.id, 'customerName', c.name, 'customerPhone', c.phone, 'amount', u.amount,
    'original', u.original, 'note', u.note, 'by', w.name, 'createdAt', u.created_at,
    'payments', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'amount', p.amount, 'method', p.method, 'by', b.name, 'ts', p.ts) order by p.ts)
                          from public.udhar_payments p join public.profiles b on b.id = p.by where p.udhar_id = u.id), '[]'),
    'edits', private.edits_json('udhar', u.id))
  from public.customers c, public.profiles w where c.id = u.customer_id and w.id = u.created_by
$$;

-- Adds stock to an item (and to one quality); optionally a new cost. Owner checked by the caller. Returns the purchase id (for Undo).
drop function if exists private.restock_(public.profiles, uuid, text, int, int);
create function private.restock_(p_user public.profiles, p_item uuid, p_code text, p_qty int, p_cost int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare it public.items; pc public.price_codes; v_before int; pid uuid;
begin
  select * into it from public.items where id = p_item for update;
  if not found then raise exception 'Item not found'; end if;
  if exists (select 1 from public.price_codes where item_id = it.id) then
    select * into pc from public.price_codes where item_id = it.id and code = p_code for update;
    if not found then raise exception 'Pick a quality'; end if;
  end if;
  perform private.check_int(p_qty, 'Qty', 1);
  update public.items set qty = qty + p_qty where id = it.id;
  if pc.code is not null then update public.price_codes set qty = coalesce(qty, 0) + p_qty where code = pc.code; end if;
  if p_cost is not null then
    perform private.check_int(p_cost, 'Cost');
    if pc.code is not null then select cost into v_before from private.price_code_costs where code = pc.code; update private.price_code_costs set cost = p_cost where code = pc.code;
    else select cost into v_before from private.item_costs where item_id = it.id; update private.item_costs set cost = p_cost where item_id = it.id; end if;
  end if;
  insert into private.purchases (item_id, code, qty, cost, old_cost, by)
  values (it.id, pc.code, p_qty, p_cost, case when v_before is distinct from p_cost then v_before end, p_user.id) returning id into pid;
  perform private.audit(p_user, format('Restocked %s%s +%s', it.name, coalesce(' (' || pc.code || ')', ''), p_qty), 'stock');
  return pid;
end $$;

-- Undo rule: the owner (on a verified device), or the same user within 10 minutes.
create or replace function private.may_undo(p_by uuid, p_at timestamptz) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_();
begin
  if u.role = 'owner' then return private.owner_(); end if;
  if p_by is distinct from u.id or p_at is null or p_at < now() - interval '10 minutes' then raise exception 'Only the owner can undo this now'; end if;
  return u;
end $$;

-- ================================================================ session & login

create or replace function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when u.id is null then null else jsonb_build_object('userId', u.id, 'name', u.name, 'role', u.role,
    'verified', u.role = 'owner' and exists (select 1 from private.verified_devices v where v.session_id = private.session_id() and v.user_id = u.id)) end
  from (select (private.me()).*) u
$$;

create or replace function public.log_login() returns void language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_();
begin perform private.audit(u, 'Logged in · ' || private.device(), 'login'); end $$;

create or replace function public.log_logout_all() returns void language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_();
begin perform private.audit(u, 'Logged out all devices', 'device'); end $$;

-- Service role only (called by the send-code Edge Function, which emails the code). Never exposed to the app.
create or replace function public.issue_login_code(p_user uuid, p_session uuid, p_purpose text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles; code text := ''; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(9);
begin
  select * into u from public.profiles where id = p_user and active and role = 'owner';
  if not found then raise exception 'Only the owner gets email codes'; end if;
  if p_purpose not in ('login', 'pin', 'worker') then raise exception 'Unknown code purpose'; end if;
  if p_purpose <> 'login' and not exists (select 1 from private.verified_devices where session_id = p_session and user_id = u.id) then
    raise exception 'Verify this device with the email code first';
  end if;
  if (select count(*) from private.login_codes where user_id = u.id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many codes this hour. Try again later.';
  end if;
  if exists (select 1 from private.login_codes where user_id = u.id and purpose = p_purpose and created_at > now() - interval '60 seconds') then
    raise exception 'Wait a minute before asking for a new code';
  end if;
  for i in 0..8 loop code := code || substr(alphabet, (get_byte(b, i) % 32) + 1, 1); end loop;
  update private.login_codes set used_at = now() where user_id = u.id and purpose = p_purpose and used_at is null;
  insert into private.login_codes (user_id, purpose, hash) values (u.id, p_purpose, extensions.crypt(code, extensions.gen_salt('bf', 8)));
  return jsonb_build_object('code', code, 'email', (select email from private.owner_email));
end $$;

create or replace function public.verify_login_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); err text;
begin
  if u.role <> 'owner' then raise exception 'Only the owner gets email codes'; end if;
  err := private.use_code(u.id, 'login', p_code);
  if err is not null then
    perform private.audit(u, 'Wrong email code', 'login', true);
    return jsonb_build_object('error', err);
  end if;
  insert into private.verified_devices (session_id, user_id, device) values (private.session_id(), u.id, private.device())
  on conflict (session_id) do nothing;
  perform private.audit(u, 'Logged in with email code · ' || private.device(), 'login');
  return jsonb_build_object('ok', true);
end $$;

-- ================================================================ catalog (anyone signed in)

create or replace function public.list_categories() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'hidden', hidden) order by sort, name) from public.categories), '[]');
end $$;

create or replace function public.list_items() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return coalesce((select jsonb_agg(private.item_json(i) order by i.created_at desc) from public.items i), '[]');
end $$;

create or replace function public.list_repairs() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return coalesce((select jsonb_agg(jsonb_build_object('code', code, 'name', name) order by code) from public.repair_codes where deleted_at is null), '[]');
end $$;

create or replace function public.list_phone_models() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return coalesce((select jsonb_agg(name order by name) from public.phone_models), '[]');
end $$;

create or replace function public.get_settings() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return (select jsonb_build_object('shopName', shop_name, 'supplierPhone', supplier_phone, 'defaultLowAt', default_low_at, 'pinSeconds', pin_seconds) from public.settings);
end $$;

create or replace function public.list_templates() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return (select jsonb_agg(jsonb_build_object('key', key, 'name', name, 'body', body) order by array_position(array['order_ready', 'udhar_reminder', 'offer', 'reorder'], key)) from public.message_templates);
end $$;

-- ================================================================ bills

create or replace function public.record_bill(p_lines jsonb, p_customer uuid, p_pay text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u public.profiles := private.user_();
  sid uuid; lid uuid; l jsonb; n int := 0; total int := 0;
  k text; q int; pr int; it public.items; pc public.price_codes; nm text; cst int; mn int; v_code text;
  first_item uuid; first_code text;
begin
  if p_pay is null or p_pay not in ('cash', 'upi', 'udhar') then raise exception 'Pick cash, UPI or udhar'; end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'Add at least one item or repair'; end if;
  if p_pay = 'udhar' and p_customer is null then raise exception 'Pick a customer for udhar'; end if;
  if p_customer is not null and not exists (select 1 from public.customers where id = p_customer) then raise exception 'Customer not found'; end if;

  insert into public.sales (worker_id, customer_id, pay) values (u.id, p_customer, p_pay) returning id into sid;
  for l in select * from jsonb_array_elements(p_lines) loop
    n := n + 1;
    k := l ->> 'kind';
    q := private.whole(l -> 'qty', 'Qty', 1);
    pr := private.whole(l -> 'price', 'Price');
    v_code := null; it := null; pc := null;
    if k = 'stock' then
      select * into it from public.items where id = (l ->> 'itemId')::uuid for update;
      if not found then raise exception 'Item not found'; end if;
      if exists (select 1 from public.price_codes where item_id = it.id) then
        select * into pc from public.price_codes where item_id = it.id and code = l ->> 'code' for update;
        if not found then raise exception 'Pick a quality for %', it.name; end if;
        if pc.qty is not null and pc.qty < q then raise exception 'Only % of % left', pc.qty, pc.code; end if;
        update public.price_codes set qty = qty - q where code = pc.code and qty is not null;
        select k2.cost, k2.min into cst, mn from private.price_code_costs k2 where k2.code = pc.code;
        v_code := pc.code;
      else
        select k2.cost, k2.min into cst, mn from private.item_costs k2 where k2.item_id = it.id;
      end if;
      if it.qty < q then raise exception 'Only % of % left', it.qty, coalesce(v_code, it.name); end if;
      update public.items set qty = qty - q where id = it.id;
      nm := it.name;
      if first_item is null then first_item := it.id; first_code := v_code; end if;
    elsif k = 'repair' then
      select r.code, r.name, rc.cost into v_code, nm, cst from public.repair_codes r join private.repair_code_costs rc on rc.code = r.code
       where r.code = l ->> 'code' and r.deleted_at is null;
      if not found then raise exception 'No repair code %', l ->> 'code'; end if;
      mn := 0;
    elsif k = 'spot' then
      nm := private.text_(l ->> 'name', 'Item name');
      cst := private.whole(l -> 'cost', 'Cost price');
      mn := 0;
    else
      raise exception 'Unknown line type';
    end if;
    insert into public.sale_lines (sale_id, pos, kind, item_id, code, name, qty, price) values (sid, n, k, it.id, v_code, nm, q, pr) returning id into lid;
    insert into private.sale_line_costs (line_id, cost, min) values (lid, coalesce(cst, 0), coalesce(mn, 0));
    total := total + q * pr;
  end loop;

  if p_pay = 'udhar' then
    insert into public.udhar (customer_id, amount, original, note, sale_id, created_by)
    select p_customer, total, total, string_agg(name, ' + ' order by pos), sid, u.id from public.sale_lines where sale_id = sid;
  end if;
  perform private.touch();
  return jsonb_build_object('saleId', sid, 'total', total, 'left',
    case when first_item is null then null
         else coalesce((select qty from public.price_codes where code = first_code), (select qty from public.items where id = first_item)) end);
end $$;

-- Undo: the same worker within 10 minutes, or the owner.
create or replace function public.void_bill(p_sale uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); s public.sales; ud public.udhar; l public.sale_lines;
begin
  select * into s from public.sales where id = p_sale for update;
  if not found then raise exception 'Bill not found'; end if;
  if s.voided_at is not null then raise exception 'This bill was already undone'; end if;
  if u.role <> 'owner' and (s.worker_id <> u.id or s.ts < now() - interval '10 minutes') then raise exception 'Only the owner can undo this bill now'; end if;
  if u.role = 'owner' then perform private.owner_(); end if;
  if exists (select 1 from public.sale_lines where sale_id = s.id and kind = 'preorder') then raise exception 'A delivered pre-order can''t be undone'; end if;
  select * into ud from public.udhar where sale_id = s.id;
  if ud.id is not null and (exists (select 1 from public.udhar_payments where udhar_id = ud.id) or exists (select 1 from public.price_edits where target = 'udhar' and target_id = ud.id)) then
    raise exception 'Part of this udhar is already paid or changed. Ask the owner.';
  end if;
  for l in select * from public.sale_lines where sale_id = s.id and kind = 'stock' loop
    update public.items set qty = qty + l.qty where id = l.item_id;
    update public.price_codes set qty = qty + l.qty where code = l.code and qty is not null;
  end loop;
  delete from public.udhar where id = ud.id;
  update public.sales set voided_at = now() where id = s.id;
  perform private.audit(u, 'Undid bill · ' || (select string_agg(name, ' + ' order by pos) from public.sale_lines where sale_id = s.id), 'edit');
  perform private.touch();
end $$;

create or replace function public.my_day() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u public.profiles := private.user_(); day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  return jsonb_build_object(
    'sales', coalesce((select jsonb_agg(private.sale_json(s, false) order by s.ts desc) from public.sales s
                       where s.worker_id = u.id and s.voided_at is null and s.ts >= day_start), '[]'),
    'expenses', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'ts', e.ts, 'label', e.label, 'amount', e.amount, 'by', u.name) order by e.ts desc)
                          from public.expenses e where e.added_by = u.id and e.ts >= day_start), '[]'));
end $$;

-- ================================================================ customers

create or replace function public.search_customers(p_q text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(trim(coalesce(p_q, '')));
begin
  perform private.user_();
  return coalesce((select jsonb_agg(private.customer_json(c)) from (
    select * from public.customers c where q = '' or position(q in lower(c.name)) > 0 or position(q in c.phone) > 0
    order by c.created_at desc limit 30) c), '[]');
end $$;

create or replace function public.add_customer(p_name text, p_phone text, p_offers_ok boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); c public.customers; dup text;
begin
  if private.phone_problem(p_phone) is not null then raise exception '%', private.phone_problem(p_phone); end if;
  select name into dup from public.customers where phone = p_phone;
  if dup is not null then raise exception 'Already saved as %', dup; end if;
  insert into public.customers (name, phone, offers_ok, created_by) values (private.text_(p_name, 'Name'), p_phone, coalesce(p_offers_ok, false), u.id) returning * into c;
  perform private.touch();
  return private.customer_json(c);
end $$;

create or replace function public.owner_customers() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.owner_();
  return coalesce((select jsonb_agg(private.customer_json(c) || jsonb_build_object(
      'spent', coalesce((select sum(l.qty * l.price) from public.sales s join public.sale_lines l on l.sale_id = s.id where s.customer_id = c.id and s.voided_at is null), 0),
      'lastVisit', (select max(s.ts) from public.sales s where s.customer_id = c.id and s.voided_at is null),
      'categoryIds', coalesce((select jsonb_agg(distinct i.category_id) from public.sales s join public.sale_lines l on l.sale_id = s.id
                               join public.items i on i.id = l.item_id where s.customer_id = c.id and s.voided_at is null), '[]'),
      'openPreorder', exists (select 1 from public.preorders p where p.customer_id = c.id and p.deleted_at is null and p.status <> 'delivered')))
    from public.customers c), '[]');
end $$;

create or replace function public.customer_history(p_customer uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.owner_();
  return coalesce((select jsonb_agg(private.sale_json(s, true) order by s.ts desc) from public.sales s where s.customer_id = p_customer and s.voided_at is null), '[]');
end $$;

create or replace function public.owner_lists() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.owner_();
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name,
    'memberIds', coalesce((select jsonb_agg(m.customer_id) from public.customer_list_members m where m.list_id = l.id), '[]')) order by l.name)
    from public.customer_lists l), '[]');
end $$;

create or replace function public.add_to_list(p_list uuid, p_new_name text, p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); lid uuid := p_list;
begin
  if lid is null then insert into public.customer_lists (name) values (private.text_(p_new_name, 'List name')) returning id into lid;
  elsif not exists (select 1 from public.customer_lists where id = lid) then raise exception 'List not found'; end if;
  insert into public.customer_list_members (list_id, customer_id, added_by)
  select lid, c.id, u.id from public.customers c where c.id = any (p_ids) on conflict do nothing;
  perform private.touch();
end $$;

create or replace function public.log_message(p_customer uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_();
begin
  insert into public.messages (customer_id, kind, sent_by) values (p_customer, p_kind, u.id);
end $$;

-- ================================================================ pre-orders

create or replace function public.list_preorders() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return coalesce((select jsonb_agg(private.preorder_json(p) order by p.created_at desc) from public.preorders p where p.deleted_at is null), '[]');
end $$;

create or replace function public.add_preorder(p_customer uuid, p_item text, p_model text, p_total int, p_advance int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); p public.preorders;
begin
  if not exists (select 1 from public.customers where id = p_customer) then raise exception 'Pick or add a customer'; end if;
  perform private.check_int(p_total, 'Total price', 1);
  perform private.check_int(p_advance, 'Advance');
  if p_advance > p_total then raise exception 'The advance is more than the price'; end if;
  insert into public.preorders (customer_id, item, model, total, advance, created_by)
  values (p_customer, private.text_(p_item, 'Item'), coalesce(nullif(trim(p_model), ''), 'Any'), p_total, p_advance, u.id) returning * into p;
  perform private.touch();
  return private.preorder_json(p);
end $$;

create or replace function public.preorder_bought(p_id uuid, p_cost int) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); p public.preorders;
begin
  select * into p from public.preorders where id = p_id and deleted_at is null for update;
  if not found or p.status <> 'advance' then raise exception 'This pre-order is not waiting to be bought'; end if;
  perform private.check_int(p_cost, 'Cost price');
  insert into private.preorder_costs (preorder_id, cost) values (p.id, p_cost) on conflict (preorder_id) do update set cost = excluded.cost;
  update public.preorders set status = 'bought', bought_by = u.id, bought_at = now() where id = p.id;
  perform private.touch();
end $$;

-- Records a pre-order sale at the final price (advance ≤ final ≤ total); the advance was counted as cash in on its own day.
create or replace function public.preorder_deliver(p_id uuid, p_final int, p_pay text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); p public.preorders; sid uuid; lid uuid; c public.customers;
begin
  select * into p from public.preorders where id = p_id and deleted_at is null for update;
  if not found or p.status <> 'bought' then raise exception 'Mark it bought first'; end if;
  if p_pay is null or p_pay not in ('cash', 'upi', 'udhar') then raise exception 'Pick cash, UPI or udhar'; end if;
  perform private.check_int(p_final, 'Final price');
  if p_final > p.total then raise exception 'More than the price %', private.rupees(p.total); end if;
  if p_final < p.advance then raise exception 'Can''t be less than the advance %', private.rupees(p.advance); end if;
  select * into c from public.customers where id = p.customer_id;
  insert into public.sales (worker_id, customer_id, pay, advance) values (u.id, p.customer_id, p_pay, p.advance) returning id into sid;
  insert into public.sale_lines (sale_id, pos, kind, name, qty, price) values (sid, 1, 'preorder', p.item || ' (' || p.model || ')', 1, p_final) returning id into lid;
  insert into private.sale_line_costs (line_id, cost, min) values (lid, coalesce((select cost from private.preorder_costs where preorder_id = p.id), 0), 0);
  if p_final < p.total then
    insert into public.price_edits (target, target_id, old, new, reason, by) values ('preorder', p.id, p.total, p_final, 'Bargain at delivery', u.id);
    perform private.audit(u, format('Pre-order price · %s %s → %s · Bargain at delivery', c.name, private.rupees(p.total), private.rupees(p_final)), 'edit');
  end if;
  if p_pay = 'udhar' and p_final > p.advance then
    insert into public.udhar (customer_id, amount, original, note, sale_id, created_by) values (p.customer_id, p_final - p.advance, p_final - p.advance, 'Pre-order · ' || p.item, sid, u.id);
  end if;
  update public.preorders set status = 'delivered', total = p_final, sale_id = sid where id = p.id;
  perform private.touch();
end $$;

-- Lowers an udhar balance or a pre-order price, with a reason. Never below what is already paid.
create or replace function public.edit_price(p_target text, p_id uuid, p_new int, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); r text := private.text_(p_reason, 'Reason'); bal int; p public.preorders; cname text;
begin
  perform private.check_int(p_new, 'New amount');
  if p_target = 'udhar' then
    perform 1 from public.udhar where id = p_id for update;
    if not found then raise exception 'Udhar not found'; end if;
    bal := private.udhar_balance(p_id);
    if p_new >= bal then raise exception 'Must be less than the current amount'; end if;
    update public.udhar set amount = amount - (bal - p_new) where id = p_id;
    insert into public.price_edits (target, target_id, old, new, reason, by) values ('udhar', p_id, bal, p_new, r, u.id);
    select c.name into cname from public.udhar d join public.customers c on c.id = d.customer_id where d.id = p_id;
    perform private.audit(u, format('Edited udhar · %s %s → %s · %s', cname, private.rupees(bal), private.rupees(p_new), r), 'edit');
  elsif p_target = 'preorder' then
    select * into p from public.preorders where id = p_id and deleted_at is null for update;
    if not found or p.status = 'delivered' then raise exception 'This pre-order is closed'; end if;
    if p_new >= p.total then raise exception 'Must be less than the current amount'; end if;
    if p_new < p.advance then raise exception 'Can''t be less than % (already paid)', private.rupees(p.advance); end if;
    update public.preorders set total = p_new where id = p.id;
    insert into public.price_edits (target, target_id, old, new, reason, by) values ('preorder', p.id, p.total, p_new, r, u.id);
    select name into cname from public.customers where id = p.customer_id;
    perform private.audit(u, format('Pre-order price · %s %s → %s · %s', cname, private.rupees(p.total), private.rupees(p_new), r), 'edit');
  else
    raise exception 'Unknown target';
  end if;
  perform private.touch();
end $$;

create or replace function public.delete_preorder(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); it text;
begin
  update public.preorders set deleted_at = now() where id = p_id and deleted_at is null returning item into it;
  if it is null then raise exception 'Pre-order not found'; end if;
  perform private.audit(u, 'Deleted pre-order · ' || it, 'edit');
  perform private.touch();
end $$;

create or replace function public.restore_preorder(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_();
begin
  update public.preorders set deleted_at = null where id = p_id;
  if not found then raise exception 'Pre-order not found'; end if;
  perform private.audit(u, 'Restored pre-order', 'edit');
  perform private.touch();
end $$;

-- ================================================================ udhar

create or replace function public.list_udhar() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return coalesce((select jsonb_agg(private.udhar_json(u) order by u.created_at desc) from public.udhar u where private.udhar_balance(u.id) > 0), '[]');
end $$;

drop function if exists public.pay_udhar(uuid, int, text);
create function public.pay_udhar(p_id uuid, p_amount int, p_method text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); pid uuid;
begin
  perform 1 from public.udhar where id = p_id for update;
  if not found then raise exception 'Udhar not found'; end if;
  perform private.check_int(p_amount, 'Amount', 1);
  if p_amount > private.udhar_balance(p_id) then raise exception 'More than the balance'; end if;
  if p_method is null or p_method not in ('cash', 'upi') then raise exception 'Pick cash or UPI'; end if;
  insert into public.udhar_payments (udhar_id, amount, method, by) values (p_id, p_amount, p_method, u.id) returning id into pid;
  perform private.touch();
  return jsonb_build_object('paymentId', pid);
end $$;

-- ================================================================ reorders & expenses

create or replace function public.list_reorders() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.user_();
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'itemId', r.item_id, 'text', r.text, 'qty', r.qty, 'by', p.name, 'ts', r.ts) order by r.ts desc)
    from public.reorders r join public.profiles p on p.id = r.added_by where r.status = 'pending'), '[]');
end $$;

create or replace function public.add_reorder(p_item uuid, p_text text, p_qty int) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_(); nm text;
begin
  if p_item is not null then
    select name into nm from public.items where id = p_item;
    if nm is null then raise exception 'Item not found'; end if;
  end if;
  insert into public.reorders (item_id, text, qty, added_by) values (p_item, coalesce(nm, private.text_(p_text, 'What to order')), private.check_int(p_qty, 'Qty', 1), u.id);
  perform private.touch();
end $$;

create or replace function public.reorder_done(p_id uuid, p_qty int, p_cost int) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); r public.reorders;
begin
  select * into r from public.reorders where id = p_id and status = 'pending' for update;
  if not found then raise exception 'Already done'; end if;
  if r.item_id is null then raise exception 'Add it as a new item first'; end if;
  perform private.restock_(u, r.item_id, (select min(code) from public.price_codes where item_id = r.item_id), p_qty, p_cost);
  update public.reorders set status = 'done' where id = r.id;
  perform private.touch();
end $$;

create or replace function public.delete_reorder(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.owner_();
  update public.reorders set status = 'deleted' where id = p_id and status = 'pending';
  if not found then raise exception 'Reorder not found'; end if;
  perform private.touch();
end $$;

create or replace function public.restore_reorder(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.owner_();
  update public.reorders set status = 'pending' where id = p_id and status = 'deleted';
  if not found then raise exception 'Reorder not found'; end if;
  perform private.touch();
end $$;

create or replace function public.add_expense(p_label text, p_amount int) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.user_();
begin
  insert into public.expenses (label, amount, added_by) values (private.text_(p_label, 'What for'), private.check_int(p_amount, 'Amount', 1), u.id);
  perform private.touch();
end $$;

-- ================================================================ owner: analytics, ledger, workers

create or replace function public.owner_period(p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.owner_();
  return jsonb_build_object(
    'sales', coalesce((select jsonb_agg(private.sale_json(s, true) order by s.ts) from public.sales s where s.voided_at is null and s.ts >= p_from and s.ts < p_to), '[]'),
    'expenses', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'ts', e.ts, 'label', e.label, 'amount', e.amount, 'by', p.name) order by e.ts)
                          from public.expenses e join public.profiles p on p.id = e.added_by where e.ts >= p_from and e.ts < p_to), '[]'),
    'udharPayments', coalesce((select jsonb_agg(jsonb_build_object('ts', y.ts, 'amount', y.amount, 'customerName', c.name, 'by', b.name) order by y.ts)
                               from public.udhar_payments y join public.udhar d on d.id = y.udhar_id join public.customers c on c.id = d.customer_id
                               join public.profiles b on b.id = y.by where y.ts >= p_from and y.ts < p_to), '[]'),
    'advances', coalesce((select jsonb_agg(jsonb_build_object('ts', p.created_at, 'amount', p.advance, 'item', p.item, 'customerName', c.name) order by p.created_at)
                          from public.preorders p join public.customers c on c.id = p.customer_id
                          where p.deleted_at is null and p.advance > 0 and p.created_at >= p_from and p.created_at < p_to), '[]'));
end $$;

create or replace function public.list_workers() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.owner_();
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'username', username, 'active', active, 'since', since) order by name)
    from public.profiles where role = 'worker'), '[]');
end $$;

-- Disabling ends the worker's sessions at once (and every function checks `active`). Logged by the profiles trigger.
create or replace function public.set_worker_active(p_worker uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.owner_();
  update public.profiles set active = p_active where id = p_worker and role = 'worker';
  if not found then raise exception 'Worker not found'; end if;
  if not p_active then delete from auth.sessions where user_id = p_worker; end if;
  perform private.touch();
end $$;

-- manage-worker Edge Function, step 1 of "add worker": owner + email code. Returns {username} or {error}.
create or replace function public.prepare_worker(p_name text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); nm text := private.text_(p_name, 'Name'); un text; err text;
begin
  un := lower(regexp_replace(nm, '[^A-Za-z0-9]', '', 'g'));
  if un !~ '^[a-z0-9]{2,30}$' then raise exception 'Use a name with at least 2 letters or digits'; end if;
  if exists (select 1 from public.profiles where username = un) then raise exception 'A worker called % already exists', nm; end if;
  err := private.use_code(u.id, 'worker', p_code);
  if err is not null then return jsonb_build_object('error', err); end if;
  return jsonb_build_object('username', un);
end $$;

-- Service role only: step 2, after the Edge Function created the auth user.
create or replace function public.add_worker_profile(p_owner uuid, p_id uuid, p_name text, p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.profiles;
begin
  select * into o from public.profiles where id = p_owner and role = 'owner';
  insert into public.profiles (id, name, username, role) values (p_id, trim(p_name), p_username, 'worker');
  perform private.audit(o, 'Added worker · ' || trim(p_name), 'worker');
  perform private.touch();
end $$;

-- manage-worker, before it sets the new password: owner check, end the worker's sessions, log it.
create or replace function public.worker_password_reset(p_worker uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); w text;
begin
  select name into w from public.profiles where id = p_worker and role = 'worker';
  if w is null then raise exception 'Worker not found'; end if;
  delete from auth.sessions where user_id = p_worker;
  perform private.audit(u, 'Reset password · ' || w, 'worker');
end $$;

-- ================================================================ cost PIN (owner)

create or replace function public.reveal_cost(p_kind text, p_key text, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); p private.cost_pin; v_rows jsonb; nm text;
begin
  select * into p from private.cost_pin for update;
  if not found then return jsonb_build_object('error', 'Set your cost PIN first (More → Cost PIN)'); end if;
  if p.locked_until > now() then return jsonb_build_object('error', 'Locked for 5 minutes after 5 wrong tries'); end if;
  if extensions.crypt(coalesce(p_pin, ''), p.hash) <> p.hash then
    update private.cost_pin set fails = case when fails + 1 >= 5 then 0 else fails + 1 end,
                                locked_until = case when fails + 1 >= 5 then now() + interval '5 minutes' end
    where id;
    perform private.audit(u, format('Wrong cost PIN (%s of 5)', p.fails + 1), 'pin', true);
    return jsonb_build_object('error', case when p.fails + 1 >= 5 then 'Locked for 5 minutes' else format('Wrong PIN · %s tries left', 4 - p.fails) end);
  end if;
  update private.cost_pin set fails = 0 where id;
  if p_kind = 'repair' then
    select jsonb_build_array(jsonb_build_object('code', null, 'cost', c.cost, 'min', null)), r.code || ' · ' || r.name into v_rows, nm
    from public.repair_codes r join private.repair_code_costs c on c.code = r.code where r.code = p_key;
  elsif p_kind = 'item' then
    select i.name, coalesce(
      (select jsonb_agg(jsonb_build_object('code', pc.code, 'cost', k.cost, 'min', k.min) order by pc.code)
         from public.price_codes pc join private.price_code_costs k on k.code = pc.code where pc.item_id = i.id),
      (select jsonb_build_array(jsonb_build_object('code', null, 'cost', k.cost, 'min', k.min)) from private.item_costs k where k.item_id = i.id))
    into nm, v_rows from public.items i where i.id = p_key::uuid;
  end if;
  if v_rows is null then raise exception 'Not found'; end if;
  perform private.audit(u, 'Revealed cost · ' || nm, 'cost');
  return jsonb_build_object('rows', v_rows);
end $$;

create or replace function public.cost_pin_length() returns int language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.owner_();
  return coalesce((select length from private.cost_pin), 0);
end $$;

create or replace function private.save_pin(p_pin text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4–6 digits'; end if;
  insert into private.cost_pin (hash, length) values (extensions.crypt(p_pin, extensions.gen_salt('bf', 8)), length(p_pin))
  on conflict (id) do update set hash = excluded.hash, length = excluded.length, fails = 0, locked_until = null;
end $$;

create or replace function public.set_cost_pin(p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); err text;
begin
  if exists (select 1 from private.cost_pin) then raise exception 'A PIN is already set. Use Change PIN.'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4–6 digits'; end if;
  err := private.use_code(u.id, 'pin', p_code);
  if err is not null then return jsonb_build_object('error', err); end if;
  perform private.save_pin(p_pin);
  perform private.audit(u, 'Set cost PIN', 'pin');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.change_cost_pin(p_old text, p_new text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); p private.cost_pin; err text;
begin
  if p_new is null or p_new !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4–6 digits'; end if;
  select * into p from private.cost_pin;
  if not found then raise exception 'Set your cost PIN first'; end if;
  if p.locked_until > now() then return jsonb_build_object('error', 'Locked for 5 minutes after 5 wrong tries'); end if;
  if extensions.crypt(coalesce(p_old, ''), p.hash) <> p.hash then
    perform private.audit(u, 'Wrong current PIN while changing it', 'pin', true);
    return jsonb_build_object('error', 'Current PIN is wrong');
  end if;
  err := private.use_code(u.id, 'pin', p_code);
  if err is not null then return jsonb_build_object('error', err); end if;
  perform private.save_pin(p_new);
  perform private.audit(u, 'Changed cost PIN', 'pin');
  return jsonb_build_object('ok', true);
end $$;

-- "Forgot PIN": the owner's login password + an email code.
create or replace function public.reset_cost_pin(p_password text, p_new text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); h text; err text;
begin
  if p_new is null or p_new !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4–6 digits'; end if;
  select encrypted_password into h from auth.users where id = u.id;
  if h is null or extensions.crypt(coalesce(p_password, ''), h) <> h then
    perform private.audit(u, 'Wrong password while resetting the cost PIN', 'pin', true);
    return jsonb_build_object('error', 'Wrong login password');
  end if;
  err := private.use_code(u.id, 'pin', p_code);
  if err is not null then return jsonb_build_object('error', err); end if;
  perform private.save_pin(p_new);
  perform private.audit(u, 'Reset cost PIN with password', 'pin');
  return jsonb_build_object('ok', true);
end $$;

-- ================================================================ stock & repair codes (owner)

create or replace function private.add_code(p_code text, p_kind text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_code is null or p_code !~ '^[A-Z0-9]{2,4}$' then raise exception 'Code “%” must be 2–4 letters or digits', coalesce(p_code, ''); end if;
  if exists (select 1 from public.codes where code = p_code) then raise exception '% is already used', p_code; end if;
  insert into public.codes (code, kind) values (p_code, p_kind);
end $$;

-- p: {name, categoryId, fits[], location, lowAt, price, simple: {qty,cost,min} | null, codes: [{code,label,price,qty,cost,min}]}
create or replace function public.add_item(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); it public.items; c jsonb; simple jsonb := p -> 'simple'; v_qty int := 0;
begin
  if not exists (select 1 from public.categories where id = (p ->> 'categoryId')::uuid) then raise exception 'Pick a category'; end if;
  if jsonb_typeof(simple) is distinct from 'object' and (jsonb_typeof(p -> 'codes') is distinct from 'array' or jsonb_array_length(p -> 'codes') = 0) then
    raise exception 'Add a cost or at least one code';
  end if;
  insert into public.items (name, category_id, fits, location, low_at, price)
  values (private.text_(p ->> 'name', 'Item name'), (p ->> 'categoryId')::uuid,
          coalesce(nullif(array(select jsonb_array_elements_text(case when jsonb_typeof(p -> 'fits') = 'array' then p -> 'fits' else '[]' end)), '{}'), '{All}'),
          coalesce(nullif(trim(p ->> 'location'), ''), '—'), private.whole(p -> 'lowAt', 'Low-stock alert'), private.whole(p -> 'price', 'Suggested price'))
  returning * into it;
  if jsonb_typeof(simple) = 'object' then
    v_qty := private.whole(simple -> 'qty', 'Qty');
    insert into private.item_costs (item_id, cost, min) values (it.id, private.whole(simple -> 'cost', 'Cost'), private.whole(simple -> 'min', 'Min'));
  else
    for c in select * from jsonb_array_elements(p -> 'codes') loop
      perform private.add_code(c ->> 'code', 'stock');
      insert into public.price_codes (code, item_id, label, price, qty)
      values (c ->> 'code', it.id, coalesce(nullif(trim(c ->> 'label'), ''), c ->> 'code'), private.whole(c -> 'price', 'Price'),
              case when jsonb_typeof(c -> 'qty') = 'number' then private.whole(c -> 'qty', 'Qty') end);
      insert into private.price_code_costs (code, cost, min) values (c ->> 'code', private.whole(c -> 'cost', 'Cost'), private.whole(c -> 'min', 'Min'));
      v_qty := v_qty + case when jsonb_typeof(c -> 'qty') = 'number' then (c ->> 'qty')::int else 0 end;
    end loop;
  end if;
  update public.items set qty = v_qty where id = it.id returning * into it;
  perform private.audit(u, format('Added item · %s (%s)', it.name, it.qty), 'stock');
  perform private.touch();
  return private.item_json(it);
end $$;

create or replace function public.set_low_at(p_item uuid, p_category uuid, p_low int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.owner_();
  update public.items set low_at = private.check_int(p_low, 'Low-stock alert') where (p_item is not null and id = p_item) or (p_item is null and category_id = p_category);
  perform private.touch();
end $$;

drop function if exists public.restock(uuid, text, int, int);
create function public.restock(p_item uuid, p_code text, p_qty int, p_cost int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare pid uuid := private.restock_(private.owner_(), p_item, p_code, p_qty, p_cost);
begin
  perform private.touch();
  return jsonb_build_object('purchaseId', pid);
end $$;

-- Rows {name, category, fits, location, qty, price, cost, min, code}; same name + codes = one item with qualities.
-- All rows or none: one bad row refuses the whole import with its row number.
create or replace function public.import_items(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); r jsonb; n int := 0; cat uuid; iid uuid; made jsonb := '{}'; q int; v_code text; lowd int;
begin
  select default_low_at into lowd from public.settings;
  for r in select * from jsonb_array_elements(p_rows) loop
    n := n + 1;
    begin
      select id into cat from public.categories where lower(name) = lower(trim(r ->> 'category'));
      if cat is null then raise exception 'category “%” doesn''t exist', r ->> 'category'; end if;
      q := private.whole(r -> 'qty', 'qty');
      v_code := nullif(upper(trim(coalesce(r ->> 'code', ''))), '');
      iid := (made ->> (r ->> 'name'))::uuid;
      if iid is null then
        insert into public.items (name, category_id, fits, location, low_at, price)
        values (private.text_(r ->> 'name', 'name'), cat, case when coalesce(trim(r ->> 'fits'), '') = '' then '{All}' else array[trim(r ->> 'fits')] end,
                coalesce(nullif(trim(r ->> 'location'), ''), '—'), lowd, private.whole(r -> 'price', 'price'))
        returning id into iid;
        made := made || jsonb_build_object(r ->> 'name', iid);
      end if;
      if v_code is null then
        insert into private.item_costs (item_id, cost, min) values (iid, private.whole(r -> 'cost', 'cost'), private.whole(r -> 'min', 'min'))
        on conflict (item_id) do update set cost = excluded.cost, min = excluded.min;
      else
        perform private.add_code(v_code, 'stock');
        insert into public.price_codes (code, item_id, label, price, qty) values (v_code, iid, v_code, private.whole(r -> 'price', 'price'), q);
        insert into private.price_code_costs (code, cost, min) values (v_code, private.whole(r -> 'cost', 'cost'), private.whole(r -> 'min', 'min'));
      end if;
      update public.items set qty = qty + q where id = iid;
    exception when others then
      raise exception 'Row %: %', n + 1, sqlerrm;
    end;
  end loop;
  perform private.audit(u, format('Imported %s rows from Excel', n), 'stock');
  perform private.touch();
  return jsonb_build_object('imported', n);
end $$;

create or replace function public.save_repair_code(p_code text, p_name text, p_cost int, p_original text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); nm text := private.text_(p_name, 'Repair');
begin
  if p_cost is not null or p_original is null then perform private.check_int(p_cost, 'Cost price'); end if;
  if p_original is null then
    perform private.add_code(p_code, 'repair');
    insert into public.repair_codes (code, name) values (p_code, nm);
    insert into private.repair_code_costs (code, cost) values (p_code, p_cost);
    perform private.audit(u, format('Added repair code · %s %s', p_code, nm), 'stock');
  else
    if not exists (select 1 from public.repair_codes where code = p_original) then raise exception 'Repair code not found'; end if;
    if p_code <> p_original then
      if p_code is null or p_code !~ '^[A-Z0-9]{2,4}$' then raise exception 'Code “%” must be 2–4 letters or digits', coalesce(p_code, ''); end if;
      if exists (select 1 from public.codes where code = p_code) then raise exception '% is already used', p_code; end if;
      update public.codes set code = p_code where code = p_original;
    end if;
    update public.repair_codes set name = nm where code = p_code;
    if p_cost is not null then update private.repair_code_costs set cost = p_cost where code = p_code; end if;
    perform private.audit(u, format('Edited repair code · %s %s', p_code, nm), 'stock');
  end if;
  perform private.touch();
end $$;

create or replace function public.delete_repair_code(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_();
begin
  update public.repair_codes set deleted_at = now() where code = p_code and deleted_at is null;
  if not found then raise exception 'Repair code not found'; end if;
  perform private.audit(u, 'Deleted repair code · ' || p_code, 'stock');
  perform private.touch();
end $$;

create or replace function public.restore_repair_code(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.owner_();
  update public.repair_codes set deleted_at = null where code = p_code;
  if not found then raise exception 'Repair code not found'; end if;
  perform private.touch();
end $$;

-- ================================================================ shop settings (owner)

create or replace function public.add_category(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare nm text;
begin
  perform private.owner_();
  nm := private.text_(p_name, 'Category name');
  if exists (select 1 from public.categories where lower(name) = lower(nm)) then raise exception '% already exists', nm; end if;
  insert into public.categories (name, sort) values (nm, coalesce((select max(sort) from public.categories), 0) + 1);
  perform private.touch();
end $$;

create or replace function public.set_category_hidden(p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.owner_();
  update public.categories set hidden = coalesce(p_hidden, false) where id = p_id;
  if not found then raise exception 'Category not found'; end if;
  perform private.touch();
end $$;

create or replace function public.save_settings(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare ph text := coalesce(p ->> 'supplierPhone', '');
begin
  perform private.owner_();
  if ph <> '' and private.phone_problem(ph) is not null then raise exception 'Supplier number: %', private.phone_problem(ph); end if;
  if (p ->> 'pinSeconds') is null or (p ->> 'pinSeconds') not in ('5', '10', '30') then raise exception 'Pick 5, 10 or 30 seconds'; end if;
  update public.settings set shop_name = private.text_(p ->> 'shopName', 'Shop name'), supplier_phone = ph,
    default_low_at = private.whole(p -> 'defaultLowAt', 'Default low-stock alert'), pin_seconds = (p ->> 'pinSeconds')::int
  where id;
  perform private.touch();
end $$;

create or replace function public.save_templates(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare t jsonb;
begin
  perform private.owner_();
  for t in select * from jsonb_array_elements(p) loop
    update public.message_templates set body = private.text_(t ->> 'body', name) where key = t ->> 'key';
  end loop;
  perform private.touch();
end $$;

-- ================================================================ activity & devices (owner)

create or replace function public.audit_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.owner_();
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id::text, 'ts', a.ts, 'who', a.who, 'what', a.what, 'kind', a.kind, 'bad', a.bad) order by a.ts desc)
    from (select * from private.audit_log order by ts desc limit 500) a), '[]');
end $$;

create or replace function public.list_devices() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.owner_();
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'who', p.name, 'name', coalesce(left(s.user_agent, 60), 'Unknown device'),
      'lastSeen', coalesce(s.updated_at, s.created_at), 'current', s.id = private.session_id())
      order by coalesce(s.updated_at, s.created_at) desc)
    from auth.sessions s join public.profiles p on p.id = s.user_id), '[]');
end $$;

create or replace function public.logout_device(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); d text;
begin
  if p_id = private.session_id() then raise exception 'Use Log out for this device'; end if;
  delete from auth.sessions where id = p_id returning coalesce(left(user_agent, 60), 'device') into d;
  if d is null then raise exception 'Device not found'; end if;
  perform private.audit(u, 'Logged out · ' || d, 'device');
end $$;

create or replace function public.logout_other_devices() returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_();
begin
  delete from auth.sessions where id <> private.session_id();
  perform private.audit(u, 'Logged out all other devices', 'device');
end $$;

-- ================================================================ undo (same user within 10 minutes, or the owner; all logged)

create or replace function public.undo_preorder_bought(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles; p public.preorders;
begin
  select * into p from public.preorders where id = p_id and deleted_at is null for update;
  if not found or p.status <> 'bought' then raise exception 'This pre-order is not marked bought'; end if;
  u := private.may_undo(p.bought_by, p.bought_at);
  delete from private.preorder_costs where preorder_id = p.id;
  update public.preorders set status = 'advance', bought_by = null, bought_at = null where id = p.id;
  perform private.audit(u, 'Undid mark bought · ' || p.item, 'edit');
  perform private.touch();
end $$;

-- Cancels the pre-order sale (and the udhar it made), puts back a price bargained at delivery, back to "bought".
create or replace function public.undo_preorder_deliver(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles; p public.preorders; s public.sales; ud public.udhar; e public.price_edits;
begin
  select * into p from public.preorders where id = p_id and deleted_at is null for update;
  if not found or p.status <> 'delivered' or p.sale_id is null then raise exception 'This pre-order is not delivered'; end if;
  select * into s from public.sales where id = p.sale_id for update;
  u := private.may_undo(s.worker_id, s.ts);
  select * into ud from public.udhar where sale_id = s.id;
  if ud.id is not null and (exists (select 1 from public.udhar_payments where udhar_id = ud.id) or exists (select 1 from public.price_edits where target = 'udhar' and target_id = ud.id)) then
    raise exception 'Part of its udhar is already paid or changed. Ask the owner.';
  end if;
  delete from public.udhar where id = ud.id;
  update public.sales set voided_at = now() where id = s.id;
  select * into e from public.price_edits where target = 'preorder' and target_id = p.id and reason = 'Bargain at delivery' and ts = s.ts;
  if e.id is not null then
    update public.preorders set total = e.old where id = p.id;
    delete from public.price_edits where id = e.id;
  end if;
  update public.preorders set status = 'bought', sale_id = null where id = p.id;
  perform private.audit(u, 'Undid delivery · ' || p.item, 'edit');
  perform private.touch();
end $$;

create or replace function public.undo_udhar_payment(p_payment uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles; y public.udhar_payments; cname text;
begin
  select * into y from public.udhar_payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;
  u := private.may_undo(y."by", y.ts);
  select c.name into cname from public.udhar d join public.customers c on c.id = d.customer_id where d.id = y.udhar_id;
  delete from public.udhar_payments where id = y.id;
  perform private.audit(u, format('Undid udhar payment %s · %s', private.rupees(y.amount), cname), 'edit');
  perform private.touch();
end $$;

-- Owner only (restock is owner-only), within 10 minutes; refused if that stock was already sold.
create or replace function public.undo_restock(p_purchase uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.owner_(); pu private.purchases; it public.items; pc public.price_codes;
begin
  select * into pu from private.purchases where id = p_purchase for update;
  if not found then raise exception 'Restock not found'; end if;
  if pu.undone_at is not null then raise exception 'This restock was already undone'; end if;
  if pu.ts < now() - interval '10 minutes' then raise exception 'Too late to undo this restock'; end if;
  select * into it from public.items where id = pu.item_id for update;
  select * into pc from public.price_codes where code = pu.code for update;
  if it.qty < pu.qty or (pc.qty is not null and pc.qty < pu.qty) then
    raise exception 'Some of this stock is already sold. Adjust it with a new restock instead.';
  end if;
  update public.items set qty = qty - pu.qty where id = it.id;
  if pc.code is not null then update public.price_codes set qty = qty - pu.qty where code = pc.code and qty is not null; end if;
  if pu.old_cost is not null then
    if pc.code is not null then update private.price_code_costs set cost = pu.old_cost where code = pc.code;
    else update private.item_costs set cost = pu.old_cost where item_id = it.id; end if;
  end if;
  update private.purchases set undone_at = now() where id = pu.id;
  perform private.audit(u, format('Undid restock %s%s −%s', it.name, coalesce(' (' || pc.code || ')', ''), pu.qty), 'stock');
  perform private.touch();
end $$;

-- ================================================================ audit triggers (cost and account changes, whoever makes them)

create or replace function private.audit_cost_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare what text;
begin
  if new.cost is distinct from old.cost then
    what := 'Cost changed · ' || coalesce((select name from public.items where id = (to_jsonb(new) ->> 'item_id')::uuid), to_jsonb(new) ->> 'code');
    perform private.audit(private.me(), format('%s %s → %s', what, private.rupees(old.cost), private.rupees(new.cost)), 'stock');
  end if;
  return new;
end $$;
create or replace trigger audit_cost after update on private.item_costs for each row execute function private.audit_cost_change();
create or replace trigger audit_cost after update on private.price_code_costs for each row execute function private.audit_cost_change();
create or replace trigger audit_cost after update on private.repair_code_costs for each row execute function private.audit_cost_change();

create or replace function private.audit_profile_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.active is distinct from old.active then
    perform private.audit(private.me(), format('%s worker · %s', case when new.active then 'Enabled' else 'Disabled' end, new.name), 'worker');
  end if;
  if new.role is distinct from old.role then
    perform private.audit(private.me(), format('Role changed · %s %s → %s', new.name, old.role, new.role), 'worker', true);
  end if;
  return new;
end $$;
create or replace trigger audit_profile after update on public.profiles for each row execute function private.audit_profile_change();

-- The audit log can't be changed or removed by anyone through the app.
create or replace function private.audit_is_append_only() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'The activity log can''t be changed'; end $$;
create or replace trigger audit_append_only before update or delete on private.audit_log for each row execute function private.audit_is_append_only();
