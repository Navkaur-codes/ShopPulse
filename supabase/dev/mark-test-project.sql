-- TEST PROJECT ONLY, once. Marks this database as the test project so supabase/dev/test-accounts.sql may run here.
-- Never run on the real project. Nothing in the app reads this table (private schema, no grants).
create table if not exists private.test_project_marker (id boolean primary key default true check (id));
