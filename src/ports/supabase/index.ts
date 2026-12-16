// Supabase mode: every call goes to a checked database function (supabase/functions.sql) or an Edge Function.
// The browser only has the project URL and the public anon key; the database decides what each login may see.
import { createClient, FunctionsHttpError } from '@supabase/supabase-js'
import { AppError, type Ports, type Session } from '../../contracts'

/** Workers and the owner log in with a name; Supabase Auth needs an email, so names map to this never-real domain. */
export const loginEmail = (username: string) => `${username.trim().toLowerCase()}@shelflekha.invalid`

/** Our checked functions refuse with `raise exception` (code P0001), written for people; anything else is mapped to plain words. */
export function plainDbError(e: { code?: string; message: string }) {
  if (e.message.startsWith('Failed to fetch')) return 'No internet. Check the connection and try again.'
  if (e.code === 'P0001') return e.message
  console.warn('database error', e.code) // the code only, never the text (it may hold personal data)
  if (e.code === '42501' || e.code?.startsWith('PGRST3')) return 'Please log in again.'
  return 'Something went wrong. Try again.'
}

export function createSupabasePorts(url: string, anonKey: string): Ports {
  const sb = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } })

  const call = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T> => {
    const { data, error } = await sb.rpc(fn, args)
    if (error) throw new AppError(plainDbError(error))
    // Wrong PINs and codes come back as {error} so the server can count the failed try.
    if (data && typeof data === 'object' && 'error' in data) throw new AppError(String((data as { error: unknown }).error))
    return data as T
  }
  /** `fallback`: the message when the function can't be reached (a refusal from the function is shown as it is). */
  const invoke = async <T,>(fn: string, body: Record<string, unknown>, fallback = 'Something went wrong. Try again.'): Promise<T> => {
    const { data, error } = await sb.functions.invoke(fn, { body })
    if (error) {
      const msg = error instanceof FunctionsHttpError ? ((await error.context.json().catch(() => null)) as { error?: string } | null)?.error : null
      throw new AppError(msg ?? fallback)
    }
    return data as T
  }
  const listeners = new Set<() => void>()
  let channel: ReturnType<typeof sb.channel> | null = null

  return {
    auth: {
      current: () => sb.auth.getSession().then(({ data }) => (data.session ? call<Session | null>('me') : null)),
      async signIn(username, password) {
        const { error } = await sb.auth.signInWithPassword({ email: loginEmail(username), password })
        if (error) throw new AppError(error.status === 400 ? 'Wrong name or password' : error.message)
        const s = await call<Session | null>('me')
        if (!s) { await sb.auth.signOut({ scope: 'local' }); throw new AppError('This account is disabled. Ask the owner.') }
        await call('log_login')
        return s
      },
      async signOut() { await sb.auth.signOut({ scope: 'local' }) },
      async signOutEverywhere() { await call('log_logout_all'); await sb.auth.signOut({ scope: 'global' }) },
      sendCode: (purpose) => invoke('send-code', { purpose }, "Couldn't send the code. Try again in a minute."),
      verifyLogin: (code) => call('verify_login_code', { p_code: code }),
    },
    catalog: {
      categories: () => call('list_categories'),
      items: () => call('list_items'),
      repairs: () => call('list_repairs'),
      phoneModels: () => call('list_phone_models'),
      settings: () => call('get_settings'),
      templates: () => call('list_templates'),
    },
    bills: {
      record: (b) => call('record_bill', { p_lines: b.lines, p_customer: b.customerId, p_pay: b.pay }),
      void: (id) => call('void_bill', { p_sale: id }),
      myDay: () => call('my_day'),
    },
    customers: {
      search: (q) => call('search_customers', { p_q: q }),
      create: (c) => call('add_customer', { p_name: c.name, p_phone: c.phone, p_offers_ok: c.offersOk }),
      list: () => call('owner_customers'),
      history: (id) => call('customer_history', { p_customer: id }),
    },
    lists: {
      list: () => call('owner_lists'),
      addTo: (t, ids) => call('add_to_list', { p_list: 'listId' in t ? t.listId : null, p_new_name: 'newName' in t ? t.newName : null, p_ids: ids }),
    },
    messages: { log: (id, kind) => call('log_message', { p_customer: id, p_kind: kind }) },
    preorders: {
      list: () => call('list_preorders'),
      create: (p) => call('add_preorder', { p_customer: p.customerId, p_item: p.item, p_model: p.model, p_total: p.total, p_advance: p.advance }),
      markBought: (id, cost) => call('preorder_bought', { p_id: id, p_cost: cost }),
      undoBought: (id) => call('undo_preorder_bought', { p_id: id }),
      deliver: (id, final, pay) => call('preorder_deliver', { p_id: id, p_final: final, p_pay: pay }),
      undoDeliver: (id) => call('undo_preorder_deliver', { p_id: id }),
      editPrice: (id, n, reason) => call('edit_price', { p_target: 'preorder', p_id: id, p_new: n, p_reason: reason }),
      remove: (id) => call('delete_preorder', { p_id: id }),
      restore: (id) => call('restore_preorder', { p_id: id }),
    },
    udhar: {
      list: () => call('list_udhar'),
      pay: (id, amount, method) => call('pay_udhar', { p_id: id, p_amount: amount, p_method: method }),
      undoPayment: (id) => call('undo_udhar_payment', { p_payment: id }),
      editAmount: (id, n, reason) => call('edit_price', { p_target: 'udhar', p_id: id, p_new: n, p_reason: reason }),
    },
    reorders: {
      list: () => call('list_reorders'),
      add: (r) => call('add_reorder', { p_item: r.itemId, p_text: r.text, p_qty: r.qty }),
      done: (id, qty, cost) => call('reorder_done', { p_id: id, p_qty: qty, p_cost: cost }),
      remove: (id) => call('delete_reorder', { p_id: id }),
      restore: (id) => call('restore_reorder', { p_id: id }),
    },
    expenses: { add: (label, amount) => call('add_expense', { p_label: label, p_amount: amount }) },
    owner: { period: (from, to) => call('owner_period', { p_from: from, p_to: to }) },
    workers: {
      list: () => call('list_workers'),
      create: (name, password, code) => invoke('manage-worker', { action: 'create', name, password, code }),
      resetPassword: (id, password) => invoke('manage-worker', { action: 'reset', workerId: id, password }),
      setActive: (id, active) => call('set_worker_active', { p_worker: id, p_active: active }),
    },
    cost: {
      reveal: (t, pin) => call<{ rows: Awaited<ReturnType<Ports['cost']['reveal']>> }>('reveal_cost',
        { p_kind: t.kind, p_key: t.kind === 'item' ? t.id : t.code, p_pin: pin }).then((r) => r.rows),
      pinLength: () => call('cost_pin_length'),
      setPin: (pin, code) => call('set_cost_pin', { p_pin: pin, p_code: code }),
      changePin: (old, pin, code) => call('change_cost_pin', { p_old: old, p_new: pin, p_code: code }),
      resetPin: (password, pin, code) => call('reset_cost_pin', { p_password: password, p_new: pin, p_code: code }),
    },
    stock: {
      addItem: (input) => call('add_item', { p: input }),
      setLowAt: (t, n) => call('set_low_at', { p_item: 'itemId' in t ? t.itemId : null, p_category: 'categoryId' in t ? t.categoryId : null, p_low: n }),
      restock: (id, code, qty, cost) => call('restock', { p_item: id, p_code: code, p_qty: qty, p_cost: cost }),
      undoRestock: (id) => call('undo_restock', { p_purchase: id }),
      importItems: (rows) => call('import_items', { p_rows: rows }),
    },
    repairs: {
      save: (r, original) => call('save_repair_code', { p_code: r.code, p_name: r.name, p_cost: r.cost, p_original: original ?? null }),
      remove: (code) => call('delete_repair_code', { p_code: code }),
      restore: (code) => call('restore_repair_code', { p_code: code }),
    },
    shop: {
      addCategory: (name) => call('add_category', { p_name: name }),
      setCategoryHidden: (id, hidden) => call('set_category_hidden', { p_id: id, p_hidden: hidden }),
      saveSettings: (s) => call('save_settings', { p: s }),
      saveTemplates: (t) => call('save_templates', { p: t }),
    },
    audit: { list: () => call('audit_list') },
    devices: {
      list: () => call('list_devices'),
      logout: (id) => call('logout_device', { p_id: id }),
      logoutOthers: () => call('logout_other_devices'),
    },
    live: {
      // One Realtime channel on public.shop_events (a timestamp row, no shop data) wakes every open screen.
      subscribe(onChange) {
        listeners.add(onChange)
        channel ??= sb.channel('shop-events')
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'shop_events' }, () => listeners.forEach((f) => f()))
          .subscribe()
        return () => {
          listeners.delete(onChange)
          if (!listeners.size && channel) { sb.removeChannel(channel); channel = null }
        }
      },
    },
  }
}
