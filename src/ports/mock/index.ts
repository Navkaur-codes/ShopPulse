// Mock mode: an in-memory stand-in for the database that enforces the same rules as the real checked functions
// (who may call what, number checks, costs never handed to a worker). Sample data only; nothing is stored.
import {
  AppError, type AuditKind, type BillLineInput, type CostRow, type Customer, type Item, type OwnerSale, type Ports,
  type Preorder, type Sale, type Session, type Udhar,
} from '../../contracts'
import { billTotal, codeTaken, phoneProblem, udharBalance } from '../../lib/logic'
import { dayKey } from '../../lib/format'
import { generate, type Db, type DbCode, type DbItem, type DbLine, type DbSale } from './sample'

/** The code every mock email "contains". */
export const MOCK_CODE = 'K7P4QX9MZ'
const UNDO_MS = 10 * 60 * 1000

const fail = (msg: string): never => { throw new AppError(msg) }
const whole = (n: number, what: string, min = 0) => (Number.isInteger(n) && n >= min ? n : fail(`${what} must be a whole number of at least ${min}`))
const text = (s: string, what: string) => s.trim() || fail(`${what} can't be empty`)
const copy = <T,>(v: T): T => structuredClone(v)

interface MockSession { userId: string; verified: boolean }

export function createMockPorts(opts: { now?: () => Date; store?: Storage } = {}): Ports {
  const now = opts.now ?? (() => new Date())
  const db: Db = generate(now())
  const KEY = 'shelflekha-mock-session'
  let session: MockSession | null = (() => { try { return JSON.parse(opts.store?.getItem(KEY) ?? 'null') } catch { return null } })()
  const setSession = (s: MockSession | null) => {
    session = s
    try { if (s) opts.store?.setItem(KEY, JSON.stringify(s)); else opts.store?.removeItem(KEY) } catch { /* storage blocked */ }
  }
  let pinFails = 0, pinLockedUntil = 0
  const listeners = new Set<() => void>()
  const changed = () => listeners.forEach((f) => f())
  const ts = () => now().toISOString()
  let seq = 0
  const id = (p: string) => `${p}-${Date.now().toString(36)}-${++seq}`

  // ---------- guards ----------
  const me = () => {
    const u = session && db.users.find((x) => x.id === session!.userId && x.active)
    return u || fail('Please log in again')
  }
  const owner = () => {
    const u = me()
    if (u.role !== 'owner') fail('Only the owner can do this')
    if (!session!.verified) fail('Verify this device with the email code first')
    return u
  }
  const checkCode = (code: string) => (code.toUpperCase().replace(/[^A-Z0-9]/g, '') === MOCK_CODE ? undefined : fail('That code is not right. Check the email and try again.'))
  /** Undo rule: the owner (verified), or the same user within 10 minutes. */
  const mayUndo = (byId: string | null, at: string | null) => {
    const u = me()
    if (u.role === 'owner') return owner()
    if (byId !== u.id || !at || now().getTime() - new Date(at).getTime() > UNDO_MS) fail('Only the owner can undo this now')
    return u
  }
  const audit = (what: string, kind: AuditKind, bad = false) => db.audit.push({ id: id('a'), ts: ts(), who: me().name, what, kind, bad })

  // ---------- projections (what the database would return) ----------
  const userName = (uid: string) => db.users.find((u) => u.id === uid)?.name ?? '—'
  const cust = (cid: string) => db.customers.find((c) => c.id === cid) ?? fail('Customer not found')
  const custBalance = (cid: string) => db.udhar.filter((u) => u.customerId === cid).reduce((a, u) => a + udharBalance(u), 0)
  const customerOut = (c: Db['customers'][number]): Customer => ({ ...c, udhar: custBalance(c.id) })
  const itemOut = (it: DbItem): Item => ({
    id: it.id, name: it.name, categoryId: it.categoryId, fits: [...it.fits], location: it.location, qty: it.qty, lowAt: it.lowAt, price: it.price,
    codes: it.codes.map((c) => ({ code: c.code, label: c.label, price: c.price, qty: c.qty })),
  })
  const saleHead = (s: DbSale) => ({
    id: s.id, ts: s.ts, workerId: s.workerId, workerName: userName(s.workerId), customerId: s.customerId,
    customerName: s.customerId ? cust(s.customerId).name : null, pay: s.pay, advance: s.advance,
  })
  const saleOut = (s: DbSale): Sale => ({ ...saleHead(s), lines: s.lines.map(({ cost: _c, min: _m, ...l }) => l) })
  const ownerSaleOut = (s: DbSale): OwnerSale => ({ ...saleHead(s), lines: copy(s.lines) })
  const live = (keep: (s: DbSale) => boolean) => db.sales.filter(keep)
  const preorderOut = (p: Db['preorders'][number]): Preorder => {
    const c = cust(p.customerId)
    return { id: p.id, customerId: c.id, customerName: c.name, customerPhone: c.phone, item: p.item, model: p.model, total: p.total, advance: p.advance,
      status: p.status, createdAt: p.createdAt, due: p.due, by: userName(p.byId), edits: copy(p.edits) }
  }
  const udharOut = (u: Db['udhar'][number]): Udhar => {
    const c = cust(u.customerId)
    return { id: u.id, customerId: c.id, customerName: c.name, customerPhone: c.phone, amount: u.amount, original: u.original, note: u.note,
      by: userName(u.byId), createdAt: u.createdAt, payments: u.payments.map((p) => ({ id: p.id, amount: p.amount, method: p.method, by: userName(p.byId), ts: p.ts })), edits: copy(u.edits) }
  }
  const find = <T extends { id: string }>(list: T[], key: string, what: string) => list.find((x) => x.id === key) ?? fail(`${what} not found`)
  const allItems = (): Item[] => db.items.map(itemOut)
  const liveRepairs = () => db.repairs.filter((r) => !r.deleted)
  const used = (code: string, except?: string) => codeTaken(allItems(), liveRepairs(), code, except)
  const checkCodeFormat = (code: string) => (/^[A-Z0-9]{2,4}$/.test(code) ? code : fail(`Code “${code}” must be 2–4 letters or digits`))

  // ---------- bills ----------
  const stockLeft = (it: DbItem, code: string | null) => (code ? it.codes.find((c) => c.code === code)?.qty ?? it.qty : it.qty)
  const moveStock = (it: DbItem, code: string | null, by: number) => {
    it.qty += by
    const c = code ? it.codes.find((x) => x.code === code) : undefined
    if (c && c.qty != null) c.qty += by
  }
  const toLine = (l: BillLineInput): DbLine => {
    const qty = whole(l.qty, 'Qty', 1), price = whole(l.price, 'Price')
    if (l.kind === 'spot') return { kind: 'spot', itemId: null, code: null, name: text(l.name, 'Item name'), qty, price, cost: whole(l.cost, 'Cost price'), min: 0 }
    if (l.kind === 'repair') {
      const rc = liveRepairs().find((r) => r.code === l.code) ?? fail(`No repair code ${l.code}`)
      return { kind: 'repair', itemId: null, code: rc.code, name: rc.name, qty, price, cost: rc.cost, min: 0 }
    }
    const it = find(db.items, l.itemId, 'Item')
    const c: DbCode | undefined = it.codes.find((x) => x.code === l.code)
    if (it.codes.length && !c) fail(`Pick a quality for ${it.name}`)
    return { kind: 'stock', itemId: it.id, code: c?.code ?? null, name: it.name, qty, price, cost: c?.cost ?? it.cost, min: c?.min ?? it.min }
  }

  const ports: Ports = {
    auth: {
      async current(): Promise<Session | null> {
        const u = session && db.users.find((x) => x.id === session!.userId && x.active)
        return u ? { userId: u.id, name: u.name, role: u.role, verified: u.role === 'owner' && session!.verified } : null
      },
      async signIn(username, password) {
        const u = db.users.find((x) => x.username === username.trim().toLowerCase())
        if (!u || !password) fail('Wrong name or password')
        if (!u!.active) fail('This account is disabled. Ask the owner.')
        setSession({ userId: u!.id, verified: false })
        return (await ports.auth.current())!
      },
      async signOut() { setSession(null) },
      async signOutEverywhere() {
        const u = me()
        db.devices = db.devices.filter((d) => d.userId !== u.id)
        audit('Logged out all devices', 'device')
        setSession(null)
      },
      async sendCode() {
        if (me().role !== 'owner') fail('Only the owner gets email codes')
        return { sentTo: 'o****@gmail.com' }
      },
      async verifyLogin(code) {
        if (me().role !== 'owner') fail('Only the owner gets email codes')
        checkCode(code)
        setSession({ ...session!, verified: true })
        audit('Logged in with email code · this device', 'login')
      },
    },

    catalog: {
      async categories() { me(); return copy(db.categories) },
      async items() { me(); return allItems() },
      async repairs() { me(); return liveRepairs().map(({ code, name }) => ({ code, name })) },
      async phoneModels() { me(); return [...db.phoneModels] },
      async settings() { me(); return copy(db.settings) },
      async templates() { me(); return copy(db.templates) },
    },

    bills: {
      async record(input) {
        const u = me()
        if (!input.lines.length) fail('Add at least one item or repair')
        const lines = input.lines.map(toLine)
        for (const l of lines.filter((x) => x.kind === 'stock')) {
          const want = lines.filter((x) => x.itemId === l.itemId && x.code === l.code).reduce((a, x) => a + x.qty, 0)
          const left = stockLeft(find(db.items, l.itemId!, 'Item'), l.code)
          if (want > left) fail(`Only ${left} of ${l.code ?? l.name} left`)
        }
        if (input.pay === 'udhar' && !input.customerId) fail('Pick a customer for udhar')
        if (input.customerId) cust(input.customerId)
        const sale: DbSale = { id: id('s'), ts: ts(), workerId: u.id, customerId: input.customerId, pay: input.pay, advance: 0, lines, voidedAt: null }
        for (const l of lines) if (l.kind === 'stock') moveStock(find(db.items, l.itemId!, 'Item'), l.code, -l.qty)
        db.sales.push(sale)
        const total = billTotal(lines)
        if (input.pay === 'udhar') db.udhar.push({ id: id('ud'), customerId: input.customerId!, amount: total, original: total, note: lines.map((l) => l.name).join(' + '),
          byId: u.id, createdAt: sale.ts, payments: [], edits: [], saleId: sale.id })
        const first = lines.find((l) => l.kind === 'stock')
        changed()
        return { saleId: sale.id, total, left: first ? stockLeft(find(db.items, first.itemId!, 'Item'), first.code) : null }
      },
      async void(saleId) {
        const u = me()
        const s = find(db.sales, saleId, 'Bill')
        if (s.voidedAt) fail('This bill was already undone')
        if (u.role !== 'owner' && (s.workerId !== u.id || now().getTime() - new Date(s.ts).getTime() > UNDO_MS)) fail('Only the owner can undo this bill now')
        const ud = db.udhar.find((x) => x.saleId === s.id)
        if (ud?.payments.length) fail('Part of this udhar is already paid. Ask the owner.')
        for (const l of s.lines) if (l.kind === 'stock') moveStock(find(db.items, l.itemId!, 'Item'), l.code, l.qty)
        db.udhar = db.udhar.filter((x) => x !== ud)
        s.voidedAt = ts()
        audit(`Undid bill · ${s.lines.map((l) => l.name).join(' + ')}`, 'edit')
        changed()
      },
      async myDay() {
        const u = me(), today = dayKey(now())
        return {
          sales: live((s) => !s.voidedAt && s.workerId === u.id && dayKey(s.ts) === today).map(saleOut),
          expenses: db.expenses.filter((e) => e.byId === u.id && dayKey(e.ts) === today).map((e) => ({ id: e.id, ts: e.ts, label: e.label, amount: e.amount, by: u.name })),
        }
      },
    },

    customers: {
      async search(q) {
        me()
        const s = q.trim().toLowerCase()
        const hit = db.customers.filter((c) => !s || c.name.toLowerCase().includes(s) || c.phone.includes(s))
        return hit.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30).map(customerOut)
      },
      async create(input) {
        me()
        const name = text(input.name, 'Name')
        const bad = phoneProblem(input.phone)
        if (bad) fail(bad)
        const dup = db.customers.find((c) => c.phone === input.phone)
        if (dup) fail(`Already saved as ${dup.name}`)
        const c = { id: id('c'), name, phone: input.phone, offersOk: input.offersOk, createdAt: ts() }
        db.customers.push(c)
        changed()
        return customerOut(c)
      },
      async list() {
        owner()
        const catOf = new Map(db.items.map((i) => [i.id, i.categoryId]))
        return db.customers.map((c) => {
          const mine = live((s) => !s.voidedAt && s.customerId === c.id)
          return {
            ...customerOut(c),
            spent: mine.reduce((a, s) => a + billTotal(s.lines), 0),
            lastVisit: mine.reduce<string | null>((a, s) => (!a || s.ts > a ? s.ts : a), null),
            categoryIds: [...new Set(mine.flatMap((s) => s.lines.map((l) => (l.itemId ? catOf.get(l.itemId) ?? '' : ''))).filter(Boolean))],
            openPreorder: db.preorders.some((p) => p.customerId === c.id && !p.deletedAt && p.status !== 'delivered'),
          }
        })
      },
      async history(customerId) {
        owner()
        return live((s) => !s.voidedAt && s.customerId === customerId).sort((a, b) => b.ts.localeCompare(a.ts)).map(ownerSaleOut)
      },
    },

    lists: {
      async list() { owner(); return copy(db.lists) },
      async addTo(target, ids) {
        owner()
        ids.forEach(cust)
        if ('listId' in target) { const l = find(db.lists, target.listId, 'List'); l.memberIds = [...new Set([...l.memberIds, ...ids])] }
        else db.lists.push({ id: id('l'), name: text(target.newName, 'List name'), memberIds: [...new Set(ids)] })
        changed()
      },
    },

    messages: { async log(customerId) { me(); cust(customerId) } },

    preorders: {
      async list() { me(); return db.preorders.filter((p) => !p.deletedAt).map(preorderOut) },
      async create(input) {
        const u = me()
        cust(input.customerId)
        const total = whole(input.total, 'Total price', 1), advance = whole(input.advance, 'Advance')
        if (advance > total) fail('The advance is more than the price')
        const p = { id: id('p'), customerId: input.customerId, item: text(input.item, 'Item'), model: input.model.trim() || 'Any', total, advance, cost: null,
          status: 'advance' as const, createdAt: ts(), due: new Date(now().getTime() + 3 * 864e5).toISOString(), byId: u.id, edits: [], deletedAt: null, saleId: null, boughtById: null, boughtAt: null }
        db.preorders.push(p)
        changed()
        return preorderOut(p)
      },
      async markBought(pid, cost) {
        const u = me()
        const p = find(db.preorders, pid, 'Pre-order')
        if (p.deletedAt || p.status !== 'advance') fail('This pre-order is not waiting to be bought')
        p.cost = whole(cost, 'Cost price')
        p.status = 'bought'
        p.boughtById = u.id
        p.boughtAt = ts()
        changed()
      },
      async undoBought(pid) {
        const p = find(db.preorders, pid, 'Pre-order')
        if (p.deletedAt || p.status !== 'bought') fail('This pre-order is not marked bought')
        mayUndo(p.boughtById, p.boughtAt)
        Object.assign(p, { status: 'advance', cost: null, boughtById: null, boughtAt: null })
        audit(`Undid mark bought · ${p.item}`, 'edit')
        changed()
      },
      async deliver(pid, finalPrice, pay) {
        const u = me()
        const p = find(db.preorders, pid, 'Pre-order')
        if (p.deletedAt || p.status !== 'bought') fail('Mark it bought first')
        const final = whole(finalPrice, 'Final price')
        if (final > p.total) fail(`More than the price ${p.total}`)
        if (final < p.advance) fail(`Can't be less than the advance ${p.advance}`)
        const sale: DbSale = { id: id('s'), ts: ts(), workerId: u.id, customerId: p.customerId, pay, advance: p.advance, voidedAt: null,
          lines: [{ kind: 'preorder', itemId: null, code: null, name: `${p.item} (${p.model})`, qty: 1, price: final, cost: p.cost ?? 0, min: 0 }] }
        if (final < p.total) {
          p.edits.unshift({ old: p.total, new: final, reason: 'Bargain at delivery', by: u.name, ts: sale.ts })
          audit(`Pre-order price · ${cust(p.customerId).name} ₹${p.total} → ₹${final} · Bargain at delivery`, 'edit')
          p.total = final
        }
        const owed = final - p.advance
        if (pay === 'udhar' && owed > 0) db.udhar.push({ id: id('ud'), customerId: p.customerId, amount: owed, original: owed, note: `Pre-order · ${p.item}`,
          byId: u.id, createdAt: sale.ts, payments: [], edits: [], saleId: sale.id })
        db.sales.push(sale)
        p.status = 'delivered'
        p.saleId = sale.id
        changed()
      },
      async undoDeliver(pid) {
        const p = find(db.preorders, pid, 'Pre-order')
        if (p.status !== 'delivered' || !p.saleId) fail('This pre-order is not delivered')
        const s = find(db.sales, p.saleId!, 'Bill')
        mayUndo(s.workerId, s.ts)
        const ud = db.udhar.find((x) => x.saleId === s.id)
        if (ud && (ud.payments.length || ud.edits.length)) fail('Part of its udhar is already paid or changed. Ask the owner.')
        db.udhar = db.udhar.filter((x) => x !== ud)
        s.voidedAt = ts()
        const bargain = p.edits[0]?.reason === 'Bargain at delivery' && p.edits[0].ts === s.ts ? p.edits.shift() : undefined
        if (bargain) p.total = bargain.old
        Object.assign(p, { status: 'bought', saleId: null })
        audit(`Undid delivery · ${p.item}`, 'edit')
        changed()
      },
      async editPrice(pid, newTotal, reason) {
        const u = me()
        const p = find(db.preorders, pid, 'Pre-order')
        if (p.deletedAt || p.status === 'delivered') fail('This pre-order is closed')
        const n = whole(newTotal, 'New amount')
        if (n >= p.total) fail('Must be less than the current amount')
        if (n < p.advance) fail(`Can't be less than ${p.advance} (already paid)`)
        p.edits.unshift({ old: p.total, new: n, reason: text(reason, 'Reason'), by: u.name, ts: ts() })
        audit(`Pre-order price · ${cust(p.customerId).name} ₹${p.total} → ₹${n} · ${reason}`, 'edit')
        p.total = n
        changed()
      },
      async remove(pid) {
        me()
        const p = find(db.preorders, pid, 'Pre-order')
        p.deletedAt = ts()
        audit(`Deleted pre-order · ${p.item}`, 'edit')
        changed()
      },
      async restore(pid) {
        me()
        find(db.preorders, pid, 'Pre-order').deletedAt = null
        changed()
      },
    },

    udhar: {
      async list() { me(); return db.udhar.filter((u) => udharBalance(u) > 0).map(udharOut) },
      async pay(uid, amount, method) {
        const u = me()
        const d = find(db.udhar, uid, 'Udhar')
        const n = whole(amount, 'Amount', 1)
        if (n > udharBalance(d)) fail('More than the balance')
        const paymentId = id('py')
        d.payments.push({ id: paymentId, amount: n, method, byId: u.id, ts: ts() })
        changed()
        return { paymentId }
      },
      async undoPayment(paymentId) {
        const d = db.udhar.find((x) => x.payments.some((p) => p.id === paymentId)) ?? fail('Payment not found')
        const p = d.payments.find((x) => x.id === paymentId)!
        mayUndo(p.byId, p.ts)
        d.payments = d.payments.filter((x) => x !== p)
        audit(`Undid udhar payment ₹${p.amount} · ${cust(d.customerId).name}`, 'edit')
        changed()
      },
      async editAmount(uid, newBalance, reason) {
        const u = me()
        const d = find(db.udhar, uid, 'Udhar')
        const bal = udharBalance(d), n = whole(newBalance, 'New amount')
        if (n >= bal) fail('Must be less than the current amount')
        d.amount = n + (d.amount - bal)
        d.edits.unshift({ old: bal, new: n, reason: text(reason, 'Reason'), by: u.name, ts: ts() })
        audit(`Edited udhar · ${cust(d.customerId).name} ₹${bal} → ₹${n} · ${reason}`, 'edit')
        changed()
      },
    },

    reorders: {
      async list() {
        me()
        return db.reorders.filter((r) => r.status === 'pending').map((r) => ({ id: r.id, itemId: r.itemId, text: r.text, qty: r.qty, by: userName(r.byId), ts: r.ts }))
      },
      async add(input) {
        const u = me()
        const it = input.itemId ? find(db.items, input.itemId, 'Item') : null
        db.reorders.unshift({ id: id('r'), itemId: it?.id ?? null, text: it?.name ?? text(input.text, 'What to order'), qty: whole(input.qty, 'Qty', 1), byId: u.id, ts: ts(), status: 'pending' })
        changed()
      },
      async done(rid, qty, cost) {
        owner()
        const r = find(db.reorders, rid, 'Reorder')
        if (r.status !== 'pending') fail('Already done')
        const it = r.itemId ? find(db.items, r.itemId, 'Item') : fail('Add it as a new item first')
        await ports.stock.restock(it.id, it.codes[0]?.code ?? null, qty, cost)
        r.status = 'done'
        changed()
      },
      async remove(rid) { owner(); find(db.reorders, rid, 'Reorder').status = 'deleted'; changed() },
      async restore(rid) { owner(); find(db.reorders, rid, 'Reorder').status = 'pending'; changed() },
    },

    expenses: {
      async add(label, amount) {
        const u = me()
        db.expenses.push({ id: id('e'), ts: ts(), label: text(label, 'What for'), amount: whole(amount, 'Amount', 1), byId: u.id })
        changed()
      },
    },

    owner: {
      async period(from, to) {
        owner()
        const inRange = (t: string) => t >= from && t < to
        return {
          sales: live((s) => !s.voidedAt && inRange(s.ts)).map(ownerSaleOut),
          expenses: db.expenses.filter((e) => inRange(e.ts)).map((e) => ({ id: e.id, ts: e.ts, label: e.label, amount: e.amount, by: userName(e.byId) })),
          udharPayments: db.udhar.flatMap((u) => u.payments.filter((p) => inRange(p.ts)).map((p) => ({ ts: p.ts, amount: p.amount, customerName: cust(u.customerId).name, by: userName(p.byId) }))),
          advances: db.preorders.filter((p) => !p.deletedAt && p.advance > 0 && inRange(p.createdAt))
            .map((p) => ({ ts: p.createdAt, amount: p.advance, item: p.item, customerName: cust(p.customerId).name })),
        }
      },
    },

    workers: {
      async list() {
        owner()
        return db.users.filter((u) => u.role === 'worker').map(({ id: wid, name, username, active, since }) => ({ id: wid, name, username, active, since }))
      },
      async create(name, password, code) {
        owner()
        checkCode(code)
        const n = text(name, 'Name')
        if (password.length < 10) fail('Password must be at least 10 characters')
        const username = n.toLowerCase().replace(/\s+/g, '')
        if (db.users.some((u) => u.username === username)) fail(`A worker called ${n} already exists`)
        db.users.push({ id: id('u'), name: n, username, role: 'worker', active: true, since: ts() })
        audit(`Added worker · ${n}`, 'worker')
        changed()
      },
      async resetPassword(wid, password) {
        owner()
        const w = find(db.users, wid, 'Worker')
        if (password.length < 10) fail('Password must be at least 10 characters')
        db.devices = db.devices.filter((d) => d.userId !== w.id)
        audit(`Reset password · ${w.name}`, 'worker')
        changed()
      },
      async setActive(wid, active) {
        owner()
        const w = find(db.users, wid, 'Worker')
        if (w.role !== 'worker') fail('Only workers can be disabled')
        w.active = active
        if (!active) db.devices = db.devices.filter((d) => d.userId !== w.id)
        audit(`${active ? 'Enabled' : 'Disabled'} worker · ${w.name}`, 'worker')
        changed()
      },
    },

    cost: {
      async reveal(target, pin) {
        owner()
        if (now().getTime() < pinLockedUntil) fail('Locked for 5 minutes after 5 wrong tries')
        if (pin !== db.pin) {
          pinFails++
          audit(`Wrong cost PIN (${pinFails} of 5)`, 'pin', true)
          if (pinFails >= 5) { pinLockedUntil = now().getTime() + 5 * 60000; pinFails = 0; fail('Locked for 5 minutes') }
          fail(`Wrong PIN · ${5 - pinFails} tries left`)
        }
        pinFails = 0
        let rows: CostRow[], name: string
        if (target.kind === 'repair') {
          const rc = db.repairs.find((r) => r.code === target.code) ?? fail('Repair code not found')
          rows = [{ code: null, cost: rc.cost, min: null }]; name = `${rc.code} · ${rc.name}`
        } else {
          const it = find(db.items, target.id, 'Item')
          rows = it.codes.length ? it.codes.map((c) => ({ code: c.code, cost: c.cost, min: c.min })) : [{ code: null, cost: it.cost, min: it.min }]
          name = it.name
        }
        audit(`Revealed cost · ${name}`, 'cost')
        return rows
      },
      async pinLength() { owner(); return db.pin.length },
      async setPin(pin, code) { owner(); checkCode(code); db.pin = newPin(pin); audit('Set cost PIN', 'pin') },
      async changePin(oldPin, pin, code) {
        owner()
        checkCode(code)
        if (oldPin !== db.pin) fail('Current PIN is wrong')
        db.pin = newPin(pin)
        audit('Changed cost PIN', 'pin')
      },
      async resetPin(password, pin, code) {
        owner()
        checkCode(code)
        if (!password) fail('Enter your login password')
        db.pin = newPin(pin)
        audit('Reset cost PIN with password', 'pin')
      },
    },

    stock: {
      async addItem(input) {
        owner()
        const name = text(input.name, 'Item name')
        if (!db.categories.some((c) => c.id === input.categoryId)) fail('Pick a category')
        const codes = input.codes.map((c) => {
          checkCodeFormat(c.code)
          if (used(c.code)) fail(`${c.code} is already used`)
          return { code: c.code, label: c.label.trim() || c.code, price: whole(c.price, 'Price'), qty: c.qty == null ? null : whole(c.qty, 'Qty'), cost: whole(c.cost, 'Cost'), min: whole(c.min, 'Min') }
        })
        if (new Set(codes.map((c) => c.code)).size !== codes.length) fail('Each code must be different')
        if (!input.simple && !codes.length) fail('Add a cost or at least one code')
        const it: DbItem = {
          id: id('i'), name, categoryId: input.categoryId, fits: input.fits.length ? input.fits : ['All'], location: input.location.trim() || '—',
          lowAt: whole(input.lowAt, 'Low-stock alert'), price: whole(input.price, 'Suggested price'),
          qty: input.simple ? whole(input.simple.qty, 'Qty') : codes.reduce((a, c) => a + (c.qty ?? 0), 0),
          cost: input.simple ? whole(input.simple.cost, 'Cost') : 0, min: input.simple ? whole(input.simple.min, 'Min') : 0, codes,
        }
        db.items.unshift(it)
        audit(`Added item · ${it.name} (${it.qty})`, 'stock')
        changed()
        return itemOut(it)
      },
      async setLowAt(target, lowAt) {
        owner()
        const n = whole(lowAt, 'Low-stock alert')
        db.items.filter((i) => ('itemId' in target ? i.id === target.itemId : i.categoryId === target.categoryId)).forEach((i) => { i.lowAt = n })
        changed()
      },
      async restock(itemId, code, qty, cost) {
        owner()
        const it = find(db.items, itemId, 'Item')
        const c = it.codes.find((x) => x.code === code)
        if (it.codes.length && !c) fail('Pick a quality')
        const n = whole(qty, 'Qty', 1)
        const before = c ? c.cost : it.cost
        it.qty += n
        if (c) c.qty = (c.qty ?? 0) + n
        if (cost != null) { const k = whole(cost, 'Cost'); if (c) c.cost = k; else it.cost = k }
        const purchaseId = id('pu')
        db.purchases.push({ id: purchaseId, itemId: it.id, code: c?.code ?? null, qty: n, oldCost: cost != null && cost !== before ? before : null, byId: me().id, ts: ts(), undone: false })
        audit(`Restocked ${it.name}${c ? ` (${c.code})` : ''} +${n}`, 'stock')
        changed()
        return { purchaseId }
      },
      async undoRestock(purchaseId) {
        owner()
        const pu = find(db.purchases, purchaseId, 'Restock')
        if (pu.undone) fail('This restock was already undone')
        if (now().getTime() - new Date(pu.ts).getTime() > UNDO_MS) fail('Too late to undo this restock')
        const it = find(db.items, pu.itemId, 'Item')
        const c = it.codes.find((x) => x.code === pu.code)
        if (it.qty < pu.qty || (c && c.qty != null && c.qty < pu.qty)) fail('Some of this stock is already sold. Adjust it with a new restock instead.')
        it.qty -= pu.qty
        if (c && c.qty != null) c.qty -= pu.qty
        if (pu.oldCost != null) { if (c) c.cost = pu.oldCost; else it.cost = pu.oldCost }
        pu.undone = true
        audit(`Undid restock ${it.name}${c ? ` (${c.code})` : ''} −${pu.qty}`, 'stock')
        changed()
      },
      async importItems(rows) {
        owner()
        const byName = new Map<string, DbItem>()
        rows.forEach((r, i) => {
          const where = `Row ${i + 2}: `
          const cat = db.categories.find((c) => c.name.toLowerCase() === r.category.trim().toLowerCase()) ?? fail(`${where}category “${r.category}” doesn't exist`)
          if (!r.name.trim()) fail(`${where}name is empty`)
          ;[r.qty, r.price, r.cost, r.min].forEach((n) => whole(n, `${where}numbers`))
          const it = byName.get(r.name) ?? { id: id('i'), name: r.name.trim(), categoryId: cat.id, fits: r.fits ? [r.fits] : ['All'], location: r.location || '—',
            qty: 0, lowAt: db.settings.defaultLowAt, price: r.price, cost: 0, min: 0, codes: [] }
          if (r.code) {
            checkCodeFormat(r.code)
            if (used(r.code) || it.codes.some((c) => c.code === r.code)) fail(`${where}${r.code} is already used`)
            it.codes.push({ code: r.code, label: r.code, price: r.price, qty: r.qty, cost: r.cost, min: r.min })
          } else { it.cost = r.cost; it.min = r.min }
          it.qty += r.qty
          byName.set(r.name, it)
        })
        db.items.unshift(...byName.values())
        audit(`Imported ${rows.length} rows from Excel`, 'stock')
        changed()
        return { imported: rows.length }
      },
    },

    repairs: {
      async save(input, original) {
        owner()
        const code = checkCodeFormat(input.code)
        if (used(code, original)) fail(`${code} is already used`)
        const at = original ? db.repairs.findIndex((r) => r.code === original) : -1
        if (original && at < 0) fail('Repair code not found')
        if (input.cost == null && at < 0) fail('Enter the cost price')
        const next = { code, name: text(input.name, 'Repair'), cost: input.cost == null ? db.repairs[at].cost : whole(input.cost, 'Cost price'), deleted: false }
        if (at >= 0) db.repairs[at] = next
        else db.repairs.push(next)
        audit(`${at >= 0 ? 'Edited' : 'Added'} repair code · ${code} ${next.name}`, 'stock')
        changed()
      },
      async remove(code) {
        owner()
        ;(db.repairs.find((r) => r.code === code) ?? fail('Repair code not found')).deleted = true
        audit(`Deleted repair code · ${code}`, 'stock')
        changed()
      },
      async restore(code) {
        owner()
        if (used(code)) fail(`${code} is already used`)
        ;(db.repairs.find((r) => r.code === code) ?? fail('Repair code not found')).deleted = false
        changed()
      },
    },

    shop: {
      async addCategory(name) {
        owner()
        const n = text(name, 'Category name')
        if (db.categories.some((c) => c.name.toLowerCase() === n.toLowerCase())) fail(`${n} already exists`)
        db.categories.push({ id: id('cat'), name: n, hidden: false })
        changed()
      },
      async setCategoryHidden(cid, hidden) { owner(); find(db.categories, cid, 'Category').hidden = hidden; changed() },
      async saveSettings(s) {
        owner()
        if (s.supplierPhone && phoneProblem(s.supplierPhone)) fail(`Supplier number: ${phoneProblem(s.supplierPhone)}`)
        if (![5, 10, 30].includes(s.pinSeconds)) fail('Pick 5, 10 or 30 seconds')
        db.settings = { shopName: text(s.shopName, 'Shop name'), supplierPhone: s.supplierPhone, defaultLowAt: whole(s.defaultLowAt, 'Default low-stock alert'), pinSeconds: s.pinSeconds }
        changed()
      },
      async saveTemplates(list) {
        owner()
        db.templates = db.templates.map((t) => ({ ...t, body: text(list.find((x) => x.key === t.key)?.body ?? t.body, t.name) }))
        changed()
      },
    },

    audit: { async list() { owner(); return copy(db.audit).sort((a, b) => b.ts.localeCompare(a.ts)) } },

    devices: {
      async list() { owner(); return db.devices.map(({ userId: _u, ...d }) => d) },
      async logout(did) {
        owner()
        const d = find(db.devices, did, 'Device')
        if (d.current) fail('Use Log out for this device')
        db.devices = db.devices.filter((x) => x !== d)
        audit(`Logged out · ${d.name}`, 'device')
        changed()
      },
      async logoutOthers() {
        owner()
        db.devices = db.devices.filter((d) => d.current)
        audit('Logged out all other devices', 'device')
        changed()
      },
    },

    live: { subscribe(onChange) { listeners.add(onChange); return () => { listeners.delete(onChange) } } },
  }
  return ports
}

const newPin = (pin: string) => (/^\d{4,6}$/.test(pin) ? pin : fail('PIN must be 4–6 digits'))
