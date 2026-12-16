-- ShelfLekha access rules. Run after functions.sql (safe to run again). Default deny everywhere:
-- * no role can read or write any table directly (RLS on, no policies, privileges revoked);
-- * the only door is the checked functions, and only signed-in users may call them;
-- * the private schema is not exposed to the web API, and nothing outside the database owner can touch it.

-- ---------------------------------------------------------------- tables: no direct access
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- The one exception: a timestamp row so phones learn "something changed" through Realtime. No shop data in it.
grant select on public.shop_events to authenticated;
drop policy if exists shop_events_read on public.shop_events;
create policy shop_events_read on public.shop_events for select to authenticated using (true);
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shop_events') then
    alter publication supabase_realtime add table public.shop_events;
  end if;
end $$;

-- ---------------------------------------------------------------- private schema: owner of the database only
revoke all on schema private from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
alter default privileges in schema private revoke all on tables from public, anon, authenticated;
alter default privileges in schema private revoke all on functions from public, anon, authenticated;

-- ---------------------------------------------------------------- functions: signed-in users only (each one checks the role itself)
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant execute on function
  public.me(), public.log_login(), public.log_logout_all(), public.verify_login_code(text),
  public.list_categories(), public.list_items(), public.list_repairs(), public.list_phone_models(), public.get_settings(), public.list_templates(),
  public.record_bill(jsonb, uuid, text), public.void_bill(uuid), public.my_day(),
  public.search_customers(text), public.add_customer(text, text, boolean), public.owner_customers(), public.customer_history(uuid),
  public.owner_lists(), public.add_to_list(uuid, text, uuid[]), public.log_message(uuid, text),
  public.list_preorders(), public.add_preorder(uuid, text, text, int, int), public.preorder_bought(uuid, int), public.preorder_deliver(uuid, int, text),
  public.edit_price(text, uuid, int, text), public.delete_preorder(uuid), public.restore_preorder(uuid),
  public.list_udhar(), public.pay_udhar(uuid, int, text), public.undo_udhar_payment(uuid),
  public.undo_preorder_bought(uuid), public.undo_preorder_deliver(uuid), public.undo_restock(uuid),
  public.list_reorders(), public.add_reorder(uuid, text, int), public.reorder_done(uuid, int, int), public.delete_reorder(uuid), public.restore_reorder(uuid),
  public.add_expense(text, int),
  public.owner_period(timestamptz, timestamptz), public.list_workers(), public.set_worker_active(uuid, boolean),
  public.prepare_worker(text, text), public.worker_password_reset(uuid),
  public.reveal_cost(text, text, text), public.cost_pin_length(), public.set_cost_pin(text, text), public.change_cost_pin(text, text, text),
  public.reset_cost_pin(text, text, text),
  public.add_item(jsonb), public.set_low_at(uuid, uuid, int), public.restock(uuid, text, int, int), public.import_items(jsonb),
  public.save_repair_code(text, text, int, text), public.delete_repair_code(text), public.restore_repair_code(text),
  public.add_category(text), public.set_category_hidden(uuid, boolean), public.save_settings(jsonb), public.save_templates(jsonb),
  public.audit_list(), public.list_devices(), public.logout_device(uuid), public.logout_other_devices()
to authenticated;

-- Edge Functions only (service role): creating a code to email, and the profile of a newly created worker.
grant execute on function public.issue_login_code(uuid, uuid, text), public.add_worker_profile(uuid, uuid, text, text) to service_role;
