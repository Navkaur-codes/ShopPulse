-- ShelfLekha schema. Run order: schema.sql → functions.sql → policies.sql (then tests/security.sql on the TEST project).
-- Public tables hold no costs. Costs, PINs, codes and the audit log live in `private`, which the web API never exposes.
-- Money is whole rupees (integer). Times are timestamptz set by the server.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;

-- ---------------------------------------------------------------- people
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  username text not null unique check (username ~ '^[a-z0-9]{2,30}$'),
  role text not null check (role in ('owner', 'worker')),
  active boolean not null default true,
  since timestamptz not null default now()
);
create unique index one_owner on public.profiles ((true)) where role = 'owner';

-- ---------------------------------------------------------------- catalog
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  sort int not null default 0,
  hidden boolean not null default false
);

create table public.phone_models (name text primary key);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  category_id uuid not null references public.categories (id),
  fits text[] not null default '{All}',
  location text not null default '—',
  qty int not null default 0 check (qty >= 0),
  low_at int not null default 3 check (low_at >= 0),
  price int not null check (price >= 0),
  created_at timestamptz not null default now()
);

-- One registry so a code is unique across stock qualities and repair codes (the Bill screen has one code box).
create table public.codes (
  code text primary key check (code ~ '^[A-Z0-9]{2,4}$'),
  kind text not null check (kind in ('stock', 'repair'))
);

create table public.price_codes (
  code text primary key references public.codes (code),
  item_id uuid not null references public.items (id) on delete cascade,
  label text not null,
  price int not null check (price >= 0),
  qty int check (qty >= 0)
);

create table public.repair_codes (
  code text primary key references public.codes (code) on update cascade,
  name text not null check (length(trim(name)) > 0),
  deleted_at timestamptz
);

-- ---------------------------------------------------------------- customers
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text not null unique check (phone ~ '^[6-9][0-9]{9}$'),
  offers_ok boolean not null default false,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index customers_name on public.customers (lower(name));

-- ---------------------------------------------------------------- bills
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  ts timestamptz not null default now(),
  worker_id uuid not null references public.profiles (id),
  customer_id uuid references public.customers (id),
  pay text not null check (pay in ('cash', 'upi', 'udhar')),
  advance int not null default 0 check (advance >= 0),
  voided_at timestamptz,
  check (pay <> 'udhar' or customer_id is not null)
);
create index sales_ts on public.sales (ts);

create table public.sale_lines (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales (id),
  pos int not null,
  kind text not null check (kind in ('stock', 'repair', 'spot', 'preorder')),
  item_id uuid references public.items (id),
  code text,
  name text not null,
  qty int not null check (qty > 0),
  price int not null check (price >= 0),
  check (kind <> 'stock' or item_id is not null),
  check (kind <> 'repair' or code is not null)
);
create index sale_lines_sale on public.sale_lines (sale_id);

-- ---------------------------------------------------------------- orders, udhar, expenses
create table public.preorders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  item text not null check (length(trim(item)) > 0),
  model text not null default 'Any',
  total int not null check (total > 0),
  advance int not null default 0 check (advance >= 0),
  status text not null default 'advance' check (status in ('advance', 'bought', 'delivered')),
  due timestamptz not null default now() + interval '3 days',
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  sale_id uuid references public.sales (id),
  deleted_at timestamptz,
  bought_by uuid references public.profiles (id),
  bought_at timestamptz,
  check (advance <= total)
);

create table public.udhar (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  amount int not null check (amount >= 0),
  original int not null check (original >= 0),
  note text not null default '',
  sale_id uuid references public.sales (id),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.udhar_payments (
  id uuid primary key default gen_random_uuid(),
  udhar_id uuid not null references public.udhar (id),
  amount int not null check (amount > 0),
  method text not null check (method in ('cash', 'upi')),
  by uuid not null references public.profiles (id),
  ts timestamptz not null default now()
);

-- A lowered amount on an udhar (new balance) or a pre-order (new total), with the reason.
create table public.price_edits (
  id uuid primary key default gen_random_uuid(),
  target text not null check (target in ('udhar', 'preorder')),
  target_id uuid not null,
  old int not null,
  new int not null check (new >= 0 and new < old),
  reason text not null check (length(trim(reason)) > 0),
  by uuid not null references public.profiles (id),
  ts timestamptz not null default now()
);
create index price_edits_target on public.price_edits (target, target_id);

create table public.reorders (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.items (id),
  text text not null check (length(trim(text)) > 0),
  qty int not null check (qty > 0),
  added_by uuid not null references public.profiles (id),
  ts timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'done', 'deleted'))
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(trim(label)) > 0),
  amount int not null check (amount > 0),
  added_by uuid not null references public.profiles (id),
  ts timestamptz not null default now()
);

-- ---------------------------------------------------------------- owner's customer tools, messages, settings
create table public.customer_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0)
);
create table public.customer_list_members (
  list_id uuid not null references public.customer_lists (id) on delete cascade,
  customer_id uuid not null references public.customers (id),
  added_by uuid not null references public.profiles (id),
  added_at timestamptz not null default now(),
  primary key (list_id, customer_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  kind text not null check (kind in ('order_ready', 'udhar_reminder', 'offer', 'reorder')),
  sent_by uuid not null references public.profiles (id),
  opened_at timestamptz not null default now()
);

create table public.message_templates (
  key text primary key check (key in ('order_ready', 'udhar_reminder', 'offer', 'reorder')),
  name text not null,
  body text not null check (length(trim(body)) > 0)
);

create table public.settings (
  id boolean primary key default true check (id),
  shop_name text not null default 'My shop',
  supplier_phone text not null default '' check (supplier_phone = '' or supplier_phone ~ '^[6-9][0-9]{9}$'),
  default_low_at int not null default 3 check (default_low_at >= 0),
  pin_seconds int not null default 10 check (pin_seconds in (5, 10, 30))
);

-- One row, bumped on every write. Realtime tells phones to reload; it carries no shop data.
create table public.shop_events (
  id boolean primary key default true check (id),
  at timestamptz not null default now()
);

-- ---------------------------------------------------------------- private (owner-only through checked functions)
create table private.item_costs (
  item_id uuid primary key references public.items (id) on delete cascade,
  cost int not null check (cost >= 0),
  min int not null check (min >= 0)
);
create table private.price_code_costs (
  code text primary key references public.price_codes (code) on delete cascade,
  cost int not null check (cost >= 0),
  min int not null check (min >= 0)
);
create table private.repair_code_costs (
  code text primary key references public.repair_codes (code) on update cascade,
  cost int not null check (cost >= 0)
);
-- Copied at billing time, so a later cost change never rewrites old profit.
create table private.sale_line_costs (
  line_id uuid primary key references public.sale_lines (id),
  cost int not null check (cost >= 0),
  min int not null check (min >= 0)
);
create table private.preorder_costs (
  preorder_id uuid primary key references public.preorders (id),
  cost int not null check (cost >= 0)
);
create table private.purchases (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id),
  code text,
  qty int not null check (qty > 0),
  cost int check (cost >= 0),
  old_cost int check (old_cost >= 0),  -- the cost this restock replaced (null = unchanged), for Undo
  by uuid not null references public.profiles (id),
  ts timestamptz not null default now(),
  undone_at timestamptz
);

create table private.owner_email (
  id boolean primary key default true check (id),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);
create table private.cost_pin (
  id boolean primary key default true check (id),
  hash text not null,
  length int not null check (length between 4 and 6),
  fails int not null default 0,
  locked_until timestamptz
);
create table private.login_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  purpose text not null check (purpose in ('login', 'pin', 'worker')),
  hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  tries int not null default 0,
  used_at timestamptz
);
create table private.verified_devices (
  session_id uuid primary key,
  user_id uuid not null references public.profiles (id),
  device text not null,
  verified_at timestamptz not null default now()
);
create table private.audit_log (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  user_id uuid,
  who text not null,
  what text not null,
  kind text not null check (kind in ('login', 'cost', 'pin', 'edit', 'stock', 'device', 'worker')),
  bad boolean not null default false
);

-- ---------------------------------------------------------------- lock everything down
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.phone_models enable row level security;
alter table public.items enable row level security;
alter table public.codes enable row level security;
alter table public.price_codes enable row level security;
alter table public.repair_codes enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_lines enable row level security;
alter table public.preorders enable row level security;
alter table public.udhar enable row level security;
alter table public.udhar_payments enable row level security;
alter table public.price_edits enable row level security;
alter table public.reorders enable row level security;
alter table public.expenses enable row level security;
alter table public.customer_lists enable row level security;
alter table public.customer_list_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_templates enable row level security;
alter table public.settings enable row level security;
alter table public.shop_events enable row level security;

-- ---------------------------------------------------------------- configuration rows (not shop data)
insert into public.settings default values;
insert into public.shop_events default values;
insert into public.categories (name, sort) values
  ('Glass', 1), ('Covers', 2), ('Cables', 3), ('Chargers', 4), ('Audio', 5), ('Memory', 6), ('Power banks', 7), ('Repair parts', 8);
insert into public.phone_models (name) values
  ('Redmi Note 13'), ('Redmi Note 12'), ('Redmi 13C'), ('iPhone 15'), ('iPhone 14'), ('iPhone 13'), ('iPhone 12'),
  ('Samsung A15'), ('Samsung A25'), ('Samsung A35'), ('Samsung A55'), ('Samsung M14'), ('Samsung S23'),
  ('Vivo Y28'), ('Vivo V29'), ('Oppo A78'), ('Oppo Reno 11'), ('Realme 12'), ('Realme Narzo 70'), ('OnePlus Nord CE4'),
  ('OnePlus 12'), ('Poco X6'), ('Moto G54'), ('iQOO Z9'), ('Nothing Phone 2a'), ('All Type-C'), ('Old Android');
insert into public.message_templates (key, name, body) values
  ('order_ready', 'Order ready', 'Hi {name}, your {item} is ready at {shop}. Balance ₹{balance}. Please collect it between 10 am and 9 pm.'),
  ('udhar_reminder', 'Udhar reminder', 'Hi {name}, a gentle reminder from {shop}: ₹{balance} is pending. You can pay by UPI or cash. Thank you!'),
  ('offer', 'Offer', 'Hi {name}! {shop} offer this week. Reply STOP to opt out.'),
  ('reorder', 'Reorder list', 'Order from {shop}:' || chr(10) || '{items}');
