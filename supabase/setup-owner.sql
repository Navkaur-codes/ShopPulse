-- One-time, per project (test now, production at go-live): make the owner's Auth user the shop owner.
-- First, in the dashboard: Authentication → Users → Add user → Create new user,
--   email OWNER_USERNAME@shelflekha.invalid (the app maps the login name to this), a strong password, Auto Confirm ✔.
-- Then replace OWNER_USERNAME, OWNER_NAME and OWNER_GMAIL below and run this in the SQL editor.
-- OWNER_GMAIL receives the login codes, so it must have Google 2-Step Verification on.
insert into public.profiles (id, name, username, role)
select id, 'OWNER_NAME', 'OWNER_USERNAME', 'owner' from auth.users where email = 'OWNER_USERNAME@shelflekha.invalid';

insert into private.owner_email (email) values ('OWNER_GMAIL')
on conflict (id) do update set email = excluded.email;

select (select count(*) from public.profiles where role = 'owner') as owners, (select count(*) from private.owner_email) as owner_emails;
