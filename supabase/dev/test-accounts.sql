-- TEST PROJECT ONLY. Never run on the real project (CLAUDE.md T7).
-- Stands in for the email-code steps until go-live (docs/email-setup.md). Run by Main straight on the database
-- (it is not a function the app can call, so it adds no way in).
-- 1. The user, in the TEST project dashboard: Authentication → Users → Add user (Auto Confirm ✔), each with a test password:
--      owner@shelflekha.invalid · aman@shelflekha.invalid · ravi@shelflekha.invalid
-- 2. Main runs this file: links those logins and sets the test cost PIN 1234.
-- 3. The owner logs in on a test browser (it stops at "Check your email"); Main runs this file again to verify that browser.
-- Fails closed: refuses unless supabase/dev/mark-test-project.sql was run on this database and no owner email is set.
-- One transaction, so after a refusal nothing below runs, whichever tool runs the file.
begin;
do $$ begin
  if to_regclass('private.test_project_marker') is null then raise exception 'Refused: not marked as the TEST project (supabase/dev/mark-test-project.sql)'; end if;
  if exists (select 1 from private.owner_email) then raise exception 'Refused: an owner email is set, so this looks like the real project'; end if;
end $$;

insert into public.profiles (id, name, username, role)
select id, initcap(split_part(email, '@', 1)), split_part(email, '@', 1), case when email = 'owner@shelflekha.invalid' then 'owner' else 'worker' end
from auth.users where email in ('owner@shelflekha.invalid', 'aman@shelflekha.invalid', 'ravi@shelflekha.invalid')
on conflict (id) do nothing;

select private.save_pin('1234') where not exists (select 1 from private.cost_pin);

insert into private.verified_devices (session_id, user_id, device)
select s.id, s.user_id, 'test browser (no email code before go-live)'
from auth.sessions s join public.profiles p on p.id = s.user_id and p.role = 'owner'
on conflict (session_id) do nothing;

select (select string_agg(username || ':' || role, ', ' order by role, username) from public.profiles) as logins,
       (select count(*) from private.verified_devices) as verified_owner_browsers;
commit;
