-- ShelfLekha security checks. TEST project only. Everything runs in one transaction and is rolled back.
-- Run: psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security.sql
-- A failing check stops with "FAIL: …". Success ends with the notice "ALL SECURITY CHECKS PASSED".
-- Self-contained: its fixtures use their own ids, names, phones and codes (X…), so it also runs on a test project that has data.
begin;

-- ---------------------------------------------------------------- helpers
create function pg_temp.refused(p_sql text, p_expect text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(lower(p_expect) in lower(sqlerrm)) = 0 then raise exception 'FAIL: % → unexpected error: %', p_sql, sqlerrm; end if;
    return;
  end;
  raise exception 'FAIL (was allowed): %', p_sql;
end $$;
create function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin if p_ok is not true then raise exception 'FAIL: %', p_what; end if; end $$;
create function pg_temp.login(p_user uuid, p_session uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'session_id', p_session, 'role', 'authenticated')::text, true)
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------------------------------------------------------------- fixtures (rolled back at the end)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.invalid'), ('00000000-0000-0000-0000-0000000000b1', 'worker@test.invalid');
insert into auth.sessions (id, user_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1'),  -- owner, verified device
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000a1'),  -- owner, new device (no code yet)
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1');  -- worker
update public.profiles set role = 'worker' where role = 'owner';  -- only one owner is allowed; the test's owner stands in (rolled back)
insert into public.profiles (id, name, username, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'Sec Owner', 'secowner', 'owner'), ('00000000-0000-0000-0000-0000000000b1', 'Sec Worker', 'secworker', 'worker');
insert into private.verified_devices (session_id, user_id, device) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'test');
select private.save_pin('1234');
insert into public.items (id, name, category_id, qty, price) values
  ('00000000-0000-0000-0000-000000000101', 'Type-C cable', (select id from public.categories where name = 'Cables'), 5, 199),
  ('00000000-0000-0000-0000-000000000102', 'A15 folder', (select id from public.categories where name = 'Repair parts'), 2, 1500);
insert into private.item_costs (item_id, cost, min) values ('00000000-0000-0000-0000-000000000101', 45, 120);
insert into public.codes (code, kind) values ('XQA', 'stock'), ('XF1', 'repair');
insert into public.price_codes (code, item_id, label, price, qty) values ('XQA', '00000000-0000-0000-0000-000000000102', 'Quality A', 700, 2);
insert into private.price_code_costs (code, cost, min) values ('XQA', 500, 600);
insert into public.repair_codes (code, name) values ('XF1', 'Folder change');
insert into private.repair_code_costs (code, cost) values ('XF1', 950);

-- ---------------------------------------------------------------- logged out (anon)
set local role anon;
select pg_temp.refused('select * from public.items', 'permission denied');
select pg_temp.refused('select * from private.item_costs', 'permission denied');
select pg_temp.refused('select public.list_items()', 'permission denied');
select pg_temp.refused('select public.record_bill(''[]'', null, ''cash'')', 'permission denied');
reset role;

-- ---------------------------------------------------------------- worker
select pg_temp.login('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
-- no direct table access, no private schema
select pg_temp.refused('select * from public.' || t, 'permission denied')
  from unnest(array['items', 'price_codes', 'repair_codes', 'sales', 'sale_lines', 'customers', 'profiles', 'udhar', 'expenses', 'preorders']) t;
select pg_temp.refused('select * from private.' || t, 'permission denied')
  from unnest(array['item_costs', 'price_code_costs', 'repair_code_costs', 'sale_line_costs', 'preorder_costs', 'cost_pin', 'login_codes', 'audit_log']) t;
select pg_temp.refused('update public.profiles set role = ''owner''', 'permission denied');
select pg_temp.refused('update public.items set qty = 99', 'permission denied');
select pg_temp.refused('insert into public.sales (worker_id, pay) values (''00000000-0000-0000-0000-0000000000a1'', ''cash'')', 'permission denied');
select pg_temp.refused('select private.me()', 'permission denied');
-- owner-only functions
select pg_temp.refused('select ' || f, 'Only the owner') from unnest(array[
  'public.owner_period(now() - interval ''1 day'', now())', 'public.owner_customers()', 'public.customer_history(null)', 'public.owner_lists()',
  'public.reveal_cost(''repair'', ''XF1'', ''1234'')', 'public.cost_pin_length()', 'public.list_workers()', 'public.audit_list()', 'public.list_devices()',
  'public.restock(''00000000-0000-0000-0000-000000000101'', null, 5, null)', 'public.add_item(''{}'')', 'public.import_items(''[]'')',
  'public.save_repair_code(''Z9'', ''x'', 1, null)', 'public.set_worker_active(''00000000-0000-0000-0000-0000000000b1'', true)',
  'public.add_category(''x'')', 'public.save_settings(''{}'')', 'public.set_low_at(null, null, 1)', 'public.logout_other_devices()']) f;
select pg_temp.refused('select public.issue_login_code(''00000000-0000-0000-0000-0000000000a1'', null, ''login'')', 'permission denied');
select pg_temp.refused('select public.add_worker_profile(null, null, ''x'', ''x'')', 'permission denied');
-- what a worker can read has no cost, min or profit
select pg_temp.check(public.list_items()::text !~ '"(cost|min)"', 'worker item list has no cost/min');
select pg_temp.check(public.list_repairs()::text !~ '"cost"', 'worker repair list has no cost');
-- checked numbers
select pg_temp.refused('select public.record_bill(''[{"kind":"repair","code":"XF1","qty":-5,"price":100}]'', null, ''cash'')', 'Qty must be');
select pg_temp.refused('select public.record_bill(''[{"kind":"repair","code":"XF1","qty":1,"price":-1}]'', null, ''cash'')', 'Price must be');
select pg_temp.refused('select public.record_bill(''[{"kind":"repair","code":"XF1","qty":1,"price":100}]'', null, ''udhar'')', 'Pick a customer');
select pg_temp.refused('select public.record_bill(''[{"kind":"stock","itemId":"00000000-0000-0000-0000-000000000101","qty":6,"price":100}]'', null, ''cash'')', 'Only 5');
-- a mixed bill: stock drops only for the stock line; the costs come from the server
select public.record_bill('[{"kind":"stock","itemId":"00000000-0000-0000-0000-000000000102","code":"XQA","qty":1,"price":650},
  {"kind":"repair","code":"XF1","qty":1,"price":1500},{"kind":"spot","name":"Pixel cover","cost":80,"qty":1,"price":200}]', null, 'cash');
select pg_temp.check(public.my_day()::text !~ '"(cost|min)"', 'my day has no cost/min');
reset role;
select pg_temp.check((select qty from public.items where id = '00000000-0000-0000-0000-000000000102') = 1 and (select qty from public.price_codes where code = 'XQA') = 1, 'stock −1 for XQA only');
select pg_temp.check((select count(*) from public.sales where worker_id = '00000000-0000-0000-0000-0000000000b1') = 1, 'bill saved under the logged-in worker');
select pg_temp.check((select array_agg(k.cost order by l.pos) from public.sale_lines l join private.sale_line_costs k on k.line_id = l.id
  where l.sale_id = (select id from public.sales where worker_id = '00000000-0000-0000-0000-0000000000b1')) = array[500, 950, 80], 'costs copied from the server');
-- undo only within 10 minutes
update public.sales set ts = now() - interval '11 minutes' where worker_id = '00000000-0000-0000-0000-0000000000b1';
do $$ declare sid uuid := (select id from public.sales where worker_id = '00000000-0000-0000-0000-0000000000b1'); begin
  perform pg_temp.login('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b');
  set local role authenticated;
  perform pg_temp.refused(format('select public.void_bill(%L)', sid), 'Only the owner can undo');
  reset role;
end $$;
-- udhar edit can't go below what is paid
do $$ declare c jsonb; uid uuid; begin
  perform pg_temp.login('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b');
  set local role authenticated;
  c := public.add_customer('Sec Rahul', '6000000001', false);
  perform public.record_bill('[{"kind":"spot","name":"Neckband","cost":500,"qty":1,"price":1000}]', (c ->> 'id')::uuid, 'udhar');
  uid := (select (u ->> 'id')::uuid from jsonb_array_elements(public.list_udhar()) u where u ->> 'customerId' = c ->> 'id');
  perform public.pay_udhar(uid, 600, 'cash');
  perform pg_temp.refused(format('select public.pay_udhar(%L, 500, ''cash'')', uid), 'More than the balance');
  perform pg_temp.refused(format('select public.edit_price(''udhar'', %L, 400, ''Bargain'')', uid), 'less than the current amount');
  perform public.edit_price('udhar', uid, 300, 'Bargain');
  perform public.pay_udhar(uid, 300, 'upi');
  perform pg_temp.check(not exists (select 1 from jsonb_array_elements(public.list_udhar()) u where u ->> 'id' = uid::text), 'udhar leaves the list at 0');
  reset role;
end $$;

-- ---------------------------------------------------------------- owner on a new device: locked until the email code
select pg_temp.login('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c');
set local role authenticated;
select pg_temp.refused('select public.owner_period(now() - interval ''1 day'', now())', 'Verify this device');
select pg_temp.refused('select public.reveal_cost(''repair'', ''XF1'', ''1234'')', 'Verify this device');
select pg_temp.check((public.verify_login_code('AAAAAAAAA') ->> 'error') is not null, 'a wrong code is refused');
reset role;

-- ---------------------------------------------------------------- the email code makes a new device verified
insert into private.owner_email (email) values ('owner@test.invalid');
do $$ declare code text; begin
  code := public.issue_login_code('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', 'login') ->> 'code';
  perform pg_temp.check(code ~ '^[A-HJ-NP-Z2-9]{9}$', '9-character code without look-alikes');
  perform pg_temp.refused('select public.issue_login_code(''00000000-0000-0000-0000-0000000000a1'', null, ''login'')', 'Wait a minute');
  perform pg_temp.login('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c');
  set local role authenticated;
  perform pg_temp.check(public.verify_login_code(code) ->> 'ok' = 'true', 'the right code verifies the device');
  perform pg_temp.check((public.verify_login_code(code) ->> 'error') is not null, 'a code works only once');
  perform pg_temp.check(public.me() ->> 'verified' = 'true', 'owner verified after the code');
  reset role;
end $$;

-- ---------------------------------------------------------------- owner flows: every checked function runs and keeps its rules
do $$ declare cat uuid; simple jsonb; coded jsonb; cust jsonb; pre jsonb; r jsonb; cnt int := (select count(*) from private.audit_log where what like 'Cost changed%'); begin
  perform pg_temp.login('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a');
  set local role authenticated;
  cat := (public.list_categories() -> 1 ->> 'id')::uuid;
  simple := public.add_item(jsonb_build_object('name', 'A35 cover', 'categoryId', cat, 'fits', '["Samsung A35"]'::jsonb, 'location', 'Box C1', 'lowAt', 3, 'price', 249,
    'simple', '{"qty": 8, "cost": 75, "min": 199}'::jsonb, 'codes', '[]'::jsonb));
  coded := public.add_item(jsonb_build_object('name', 'A55 folder', 'categoryId', cat, 'fits', '[]'::jsonb, 'location', '', 'lowAt', 1, 'price', 4000, 'simple', null,
    'codes', '[{"code":"XQB","label":"Quality A","price":3500,"qty":2,"cost":2500,"min":3000},{"code":"XQC","label":"Original","price":5000,"qty":null,"cost":4000,"min":4500}]'::jsonb));
  perform pg_temp.check((simple ->> 'qty')::int = 8 and (coded ->> 'qty')::int = 2 and jsonb_array_length(coded -> 'codes') = 2, 'items added');
  perform pg_temp.check(simple::text !~ '"(cost|min)"', 'item JSON never carries cost');
  perform pg_temp.refused(format('select public.add_item(%L)', jsonb_build_object('name', 'x', 'categoryId', cat, 'lowAt', 1, 'price', 1, 'codes', '[{"code":"XF1","price":1,"cost":1,"min":1}]'::jsonb)), 'already used');
  perform public.restock((coded ->> 'id')::uuid, 'XQB', 3, 2600);
  perform pg_temp.check((public.reveal_cost('item', coded ->> 'id', '1234') -> 'rows' -> 0 ->> 'cost')::int = 2600, 'restock updated the cost');
  perform pg_temp.check((public.reveal_cost('item', simple ->> 'id', '1234') -> 'rows' -> 0 ->> 'min')::int = 199, 'simple item cost');
  perform public.set_low_at(null, cat, 2);
  perform pg_temp.check(public.import_items('[{"name":"Neckband","category":"Audio","fits":"","location":"Rack E2","qty":4,"price":899,"cost":450,"min":699,"code":""},
    {"name":"iPhone 14 folder","category":"Repair parts","fits":"iPhone 14","location":"","qty":2,"price":3600,"cost":2900,"min":3300,"code":"XHA"}]') ->> 'imported' = '2', 'import');
  perform pg_temp.refused('select public.import_items(''[{"name":"x","category":"Watches","qty":1,"price":1,"cost":1,"min":1,"code":""}]'')', 'Row 2');
  perform public.save_repair_code('XB1', 'Battery change', 480, null);
  perform public.save_repair_code('XB2', 'Battery change · Note 12', 500, 'XB1');
  perform pg_temp.check((public.reveal_cost('repair', 'XB2', '1234') -> 'rows' -> 0 ->> 'cost')::int = 500, 'repair code renamed and costed');
  perform public.delete_repair_code('XB2');
  perform pg_temp.check(public.list_repairs()::text !~ 'XB2', 'deleted repair code hidden');
  perform public.restore_repair_code('XB2');
  perform public.add_category('Sec test category');
  perform pg_temp.refused('select public.add_category(''sec test category'')', 'already exists');
  perform public.set_category_hidden(cat, true);
  perform public.save_settings('{"shopName":"Mobile Point","supplierPhone":"9876501234","defaultLowAt":3,"pinSeconds":10}');
  perform pg_temp.refused('select public.save_settings(''{"shopName":"x","supplierPhone":"12345","defaultLowAt":3,"pinSeconds":10}'')', 'Supplier number');
  perform public.save_templates('[{"key":"offer","body":"Hi {name}, 10% off at {shop}."}]');
  -- pre-order: advance → bought → delivered at a bargained price, part on udhar
  cust := public.add_customer('Secpriya', '6000000002', true);
  perform pg_temp.refused('select public.add_customer(''Other'', ''6000000002'', false)', 'Already saved as Secpriya');
  pre := public.add_preorder((cust ->> 'id')::uuid, 'Back panel', 'A55', 1500, 500);
  perform public.edit_price('preorder', (pre ->> 'id')::uuid, 1450, 'Bargain');
  perform pg_temp.refused(format('select public.edit_price(''preorder'', %L, 400, ''Bargain'')', pre ->> 'id'), 'already paid');
  perform pg_temp.refused(format('select public.preorder_deliver(%L, 1400, ''cash'')', pre ->> 'id'), 'Mark it bought first');
  perform public.preorder_bought((pre ->> 'id')::uuid, 900);
  perform public.preorder_deliver((pre ->> 'id')::uuid, 1400, 'udhar');
  r := public.owner_period(now() - interval '1 hour', now() + interval '1 hour');
  perform pg_temp.check(exists (select 1 from jsonb_array_elements(r -> 'sales') s where s -> 'lines' -> 0 ->> 'kind' = 'preorder'
    and (s -> 'lines' -> 0 ->> 'price')::int = 1400 and (s -> 'lines' -> 0 ->> 'cost')::int = 900 and (s ->> 'advance')::int = 500), 'pre-order sale at the final price');
  perform pg_temp.check(exists (select 1 from jsonb_array_elements(r -> 'advances') a where a ->> 'customerName' = 'Secpriya' and (a ->> 'amount')::int = 500), 'advance listed on its day');
  perform pg_temp.check(exists (select 1 from jsonb_array_elements(public.list_udhar()) u where (u ->> 'amount')::int = 900), 'balance on udhar');
  perform public.delete_preorder((public.add_preorder((cust ->> 'id')::uuid, 'Cover', 'Any', 300, 0) ->> 'id')::uuid);
  perform pg_temp.check(not exists (select 1 from jsonb_array_elements(public.list_preorders()) p where p ->> 'customerId' = cust ->> 'id' and p ->> 'item' = 'Cover'), 'deleted pre-order hidden');
  -- reorder → done adds stock
  perform public.add_reorder((simple ->> 'id')::uuid, null, 10);
  perform public.reorder_done((public.list_reorders() -> 0 ->> 'id')::uuid, 10, null);
  perform pg_temp.check(exists (select 1 from jsonb_array_elements(public.list_items()) i where i ->> 'id' = simple ->> 'id' and (i ->> 'qty')::int = 18), 'reorder done → stock 18');
  perform public.add_reorder(null, 'Pixel 8a covers', 5);
  perform pg_temp.refused(format('select public.reorder_done(%L, 5, null)', public.list_reorders() -> 0 ->> 'id'), 'new item first');
  perform public.delete_reorder((public.list_reorders() -> 0 ->> 'id')::uuid);
  perform public.add_expense('Tea', 40);
  perform public.add_to_list(null, 'Offers', array[(cust ->> 'id')::uuid]);
  perform public.log_message((cust ->> 'id')::uuid, 'offer');
  -- every owner read runs
  perform pg_temp.check(jsonb_array_length(public.owner_customers()) >= 2 and jsonb_array_length(public.customer_history((cust ->> 'id')::uuid)) = 1
    and jsonb_array_length(public.owner_lists()) >= 1 and jsonb_array_length(public.list_workers()) >= 1 and jsonb_array_length(public.audit_list()) > 5
    and jsonb_array_length(public.list_devices()) >= 2 and public.cost_pin_length() = 4 and public.get_settings() ->> 'shopName' = 'Mobile Point'
    and jsonb_array_length(public.list_templates()) = 4 and jsonb_array_length(public.list_phone_models()) > 20
    and jsonb_array_length(public.search_customers('secpriya')) = 1 and jsonb_array_length(public.my_day() -> 'expenses') = 1, 'owner reads');
  perform pg_temp.refused('select public.set_cost_pin(''5678'', ''x'')', 'already set');
  perform pg_temp.check(public.change_cost_pin('9999', '5678', 'x') ->> 'error' = 'Current PIN is wrong', 'change PIN needs the old PIN');
  perform pg_temp.check(public.reset_cost_pin('wrong', '5678', 'x') ->> 'error' = 'Wrong login password', 'forgot PIN needs the password');
  perform pg_temp.refused('select public.logout_device(''00000000-0000-0000-0000-00000000000a'')', 'this device');
  reset role;
  perform pg_temp.check((select count(*) from private.audit_log where what like 'Cost changed%') - cnt = 2, 'cost changes (restock XQB, repair XB2) logged by the trigger');
end $$;

-- ---------------------------------------------------------------- undo: same user within 10 minutes, or the owner; all logged
do $$ declare cust uuid; pre uuid; ud uuid; pay uuid; pur uuid; cable uuid := '00000000-0000-0000-0000-000000000101';
  undos int := (select count(*) from private.audit_log where what like 'Undid %'); begin
  -- worker: mark bought → undo; an old one only the owner can undo
  perform pg_temp.login('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b');
  set local role authenticated;
  cust := (public.add_customer('Sec Undo', '6000000003', false) ->> 'id')::uuid;
  pre := (public.add_preorder(cust, 'Flip cover', 'A15', 600, 100) ->> 'id')::uuid;
  perform public.preorder_bought(pre, 250);
  perform public.undo_preorder_bought(pre);
  perform pg_temp.check((select p ->> 'status' from jsonb_array_elements(public.list_preorders()) p where (p ->> 'id')::uuid = pre) = 'advance', 'undo bought → advance');
  perform public.preorder_bought(pre, 260);
  reset role;
  update public.preorders set bought_at = now() - interval '11 minutes' where id = pre;
  perform pg_temp.login('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b');
  set local role authenticated;
  perform pg_temp.refused(format('select public.undo_preorder_bought(%L)', pre), 'Only the owner can undo');
  -- deliver at a bargained price on udhar → undo puts back price, status and removes the udhar
  perform public.preorder_deliver(pre, 550, 'udhar');
  perform pg_temp.check(exists (select 1 from jsonb_array_elements(public.list_udhar()) u where (u ->> 'customerId')::uuid = cust), 'delivery made udhar');
  perform public.undo_preorder_deliver(pre);
  perform pg_temp.check((select (p ->> 'status') || ' ' || (p ->> 'total') from jsonb_array_elements(public.list_preorders()) p where (p ->> 'id')::uuid = pre) = 'bought 600', 'undo delivery → bought at the old price');
  perform pg_temp.check(not exists (select 1 from jsonb_array_elements(public.list_udhar()) u where (u ->> 'customerId')::uuid = cust), 'undo delivery removed its udhar');
  -- udhar payment → undo by the same worker
  perform public.record_bill('[{"kind":"spot","name":"Case","cost":100,"qty":1,"price":500}]', cust, 'udhar');
  ud := (select (u ->> 'id')::uuid from jsonb_array_elements(public.list_udhar()) u where (u ->> 'customerId')::uuid = cust);
  pay := (public.pay_udhar(ud, 200, 'cash') ->> 'paymentId')::uuid;
  perform pg_temp.check((select (u -> 'payments' -> 0 ->> 'id')::uuid from jsonb_array_elements(public.list_udhar()) u where (u ->> 'id')::uuid = ud) = pay, 'payment id listed');
  perform public.undo_udhar_payment(pay);
  pay := (public.pay_udhar(ud, 300, 'upi') ->> 'paymentId')::uuid;
  perform pg_temp.refused('select public.undo_restock(''00000000-0000-0000-0000-000000000000'')', 'Only the owner');
  reset role;
  update public.udhar_payments set ts = now() - interval '11 minutes' where id = pay;
  perform pg_temp.check((select amount from public.udhar where id = ud) - (select coalesce(sum(amount), 0) from public.udhar_payments where udhar_id = ud) = 200, 'undo payment put the balance back');
  perform pg_temp.login('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b');
  set local role authenticated;
  perform pg_temp.refused(format('select public.undo_udhar_payment(%L)', pay), 'Only the owner can undo');
  reset role;
  -- verified owner: undoes the old payment and the old mark-bought; restock with a new cost → undo restores qty and cost
  perform pg_temp.login('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a');
  set local role authenticated;
  perform public.undo_udhar_payment(pay);
  pur := (public.restock(cable, null, 3, 60) ->> 'purchaseId')::uuid;
  perform public.undo_restock(pur);
  perform pg_temp.refused(format('select public.undo_restock(%L)', pur), 'already undone');
  perform pg_temp.check((public.reveal_cost('item', cable::text, '1234') -> 'rows' -> 0 ->> 'cost')::int = 45, 'undo restock restored the old cost');
  pur := (public.restock(cable, null, 2, null) ->> 'purchaseId')::uuid;
  perform public.record_bill(format('[{"kind":"stock","itemId":"%s","qty":7,"price":199}]', cable)::jsonb, null, 'cash');
  perform pg_temp.refused(format('select public.undo_restock(%L)', pur), 'already sold');
  -- repair edit without a cost keeps the old cost; a new code needs one
  perform public.save_repair_code('XF1', 'Folder change (copy)', null, 'XF1');
  perform pg_temp.check((public.reveal_cost('repair', 'XF1', '1234') -> 'rows' -> 0 ->> 'cost')::int = 950, 'repair edit kept the cost');
  perform pg_temp.refused('select public.save_repair_code(''XK9'', ''Speaker'', null, null)', 'Cost price must be');
  reset role;
  perform pg_temp.check((select qty from public.items where id = cable) = 0, 'cable sold out after the undone restock');
  perform pg_temp.check((select count(*) from private.audit_log where what like 'Undid %') - undos = 5, 'every undo is logged');
end $$;

-- ---------------------------------------------------------------- verified owner: PIN lockout and the append-only log
select pg_temp.login('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a');
set local role authenticated;
select pg_temp.check((public.reveal_cost('repair', 'XF1', '0000') ->> 'error') like 'Wrong PIN%', 'wrong PIN ' || n) from generate_series(1, 4) n;
select pg_temp.check((public.reveal_cost('repair', 'XF1', '0000') ->> 'error') like 'Locked%', '5th wrong PIN locks');
select pg_temp.check((public.reveal_cost('repair', 'XF1', '1234') ->> 'error') like 'Locked%', 'locked even with the right PIN');
select pg_temp.check(public.owner_period(now() - interval '1 day', now() + interval '1 day') -> 'sales' -> 0 -> 'lines' -> 0 ? 'cost', 'owner sees costs');
select pg_temp.refused('select public.save_repair_code(''XQA'', ''x'', 1, null)', 'already used');
reset role;
select pg_temp.check((select count(*) from private.audit_log where kind = 'pin' and bad) >= 5, 'wrong PINs are logged');
select pg_temp.refused('delete from private.audit_log where true', 'can''t be changed');
select pg_temp.refused('update private.audit_log set what = ''x'' where true', 'can''t be changed');

-- ---------------------------------------------------------------- lost phone: an ended session and a disabled worker are refused at once
delete from auth.sessions where id = '00000000-0000-0000-0000-00000000000b';
select pg_temp.login('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select pg_temp.refused('select public.list_items()', 'Please log in again');
reset role;
insert into auth.sessions (id, user_id) values ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000b1');
update public.profiles set active = false where username = 'secworker';
select pg_temp.login('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000d');
set local role authenticated;
select pg_temp.refused('select public.list_items()', 'Please log in again');
reset role;

do $$ begin raise notice 'ALL SECURITY CHECKS PASSED'; end $$;
rollback;
