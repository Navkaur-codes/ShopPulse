-- Stage 2 (Undo buttons) for a database made from the Stage 0 schema.sql (the test project).
-- Fresh installs get these columns from schema.sql. Then re-run functions.sql and policies.sql.
alter table public.preorders add column if not exists bought_by uuid references public.profiles (id);
alter table public.preorders add column if not exists bought_at timestamptz;
alter table private.purchases add column if not exists old_cost int check (old_cost >= 0);
alter table private.purchases add column if not exists undone_at timestamptz;
