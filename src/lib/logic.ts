import type { Category, ImportRow, Item, LineKind, OwnerLine, OwnerSale, RepairCode, Sale, SaleLine } from '../contracts'
import { addDays, dateLong, dayKey, fromKey, monthKey, monthLabel } from './format'

// ---------- Stock ----------

export type StockState = 'in' | 'low' | 'out'
export const stockState = (it: Item): StockState => (it.qty <= 0 ? 'out' : it.qty <= it.lowAt ? 'low' : 'in')

/** Qty left for an item, or for one quality when that quality tracks its own qty. */
export const available = (it: Item, code: string | null) => it.codes.find((c) => c.code === code)?.qty ?? it.qty

/** Every word must appear in the name, location, category, fits or codes ("cover a15", "note 13"). */
export function searchItems(items: Item[], cats: Category[], q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return items
  const catName = new Map(cats.map((c) => [c.id, c.name]))
  return items.filter((it) => {
    const hay = [it.name, it.location, catName.get(it.categoryId) ?? '', ...it.fits, ...it.codes.flatMap((c) => [c.code, c.label])].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

// ---------- Codes (one code box for stock qualities and repairs; codes are unique across both) ----------

export type CodeHit = { kind: 'stock'; item: Item; code: Item['codes'][number] } | { kind: 'repair'; repair: RepairCode }

export function findCode(items: Item[], repairs: RepairCode[], code: string): CodeHit | undefined {
  const repair = repairs.find((r) => r.code === code)
  if (repair) return { kind: 'repair', repair }
  for (const item of items) {
    const c = item.codes.find((x) => x.code === code)
    if (c) return { kind: 'stock', item, code: c }
  }
}

/** True when `code` is already used by another item quality or repair (`except` = the code being edited). */
export const codeTaken = (items: Item[], repairs: RepairCode[], code: string, except?: string) =>
  code !== except && findCode(items, repairs, code) !== undefined

// ---------- Bills ----------

export const lineTotal = (l: { qty: number; price: number }) => l.qty * l.price
export const billTotal = (lines: { qty: number; price: number }[]) => lines.reduce((a, l) => a + lineTotal(l), 0)
export const saleTotal = (s: Sale | OwnerSale) => billTotal(s.lines)

export const KIND_LABEL: Record<LineKind, string> = { stock: 'Stock', repair: 'Repair', spot: 'On-spot', preorder: 'Pre-order' }

/** Ledger label: "Sale", "Repair", "On-spot", "Pre-order", or "Bill" when one bill mixes kinds. */
export function billKind(s: { lines: SaleLine[] }) {
  const kinds = new Set(s.lines.map((l) => l.kind))
  if (kinds.size > 1) return 'Bill'
  return kinds.has('stock') ? 'Sale' : KIND_LABEL[s.lines[0].kind]
}

// ---------- Owner money (owner-only data in, plain numbers out) ----------

export const lineProfit = (l: OwnerLine) => (l.price - l.cost) * l.qty
/** Repair, on-spot and pre-order lines have min 0, so they are never below minimum. */
export const belowMin = (l: OwnerLine) => l.price < l.min

export interface Summary { sales: number; profit: number; bills: number; items: number; cash: number; upi: number; udhar: number }

export function summarize(list: OwnerSale[]): Summary {
  const t: Summary = { sales: 0, profit: 0, bills: list.length, items: 0, cash: 0, upi: 0, udhar: 0 }
  for (const s of list) {
    const v = saleTotal(s)
    t.sales += v
    t[s.pay] += v
    for (const l of s.lines) { t.profit += lineProfit(l); t.items += l.qty }
  }
  return t
}

export function byKind(list: OwnerSale[]): Record<LineKind, { sales: number; profit: number }> {
  const out = { stock: { sales: 0, profit: 0 }, repair: { sales: 0, profit: 0 }, spot: { sales: 0, profit: 0 }, preorder: { sales: 0, profit: 0 } }
  for (const s of list) for (const l of s.lines) { out[l.kind].sales += lineTotal(l); out[l.kind].profit += lineProfit(l) }
  return out
}

export function repairsByCode(list: OwnerSale[]) {
  const m = new Map<string, { code: string; name: string; count: number; sales: number; profit: number }>()
  for (const s of list) for (const l of s.lines) {
    if (l.kind !== 'repair' || !l.code) continue
    const r = m.get(l.code) ?? { code: l.code, name: l.name, count: 0, sales: 0, profit: 0 }
    r.count += l.qty; r.sales += lineTotal(l); r.profit += lineProfit(l)
    m.set(l.code, r)
  }
  return [...m.values()].sort((a, b) => b.sales - a.sales)
}

export type Period = 'day' | 'month' | 'year'

/** The period being viewed, the one it's compared with (the same span so far for a running month/year), and chart buckets. */
export function periodOf(tab: Period, day: string, month: string, year: number, now = new Date()) {
  if (tab === 'day') {
    const prevKey = dayKey(addDays(fromKey(day), -1))
    return {
      label: dateLong(fromKey(day)), cmp: 'vs day before',
      inCur: (ts: string) => dayKey(ts) === day, inPrev: (ts: string) => dayKey(ts) === prevKey,
      buckets: Array.from({ length: 12 }, (_, i) => ({ k: String(9 + i), label: `${(9 + i) % 12 || 12}${9 + i < 12 ? 'a' : 'p'}`, of: (ts: string) => String(new Date(ts).getHours()) })),
    }
  }
  if (tab === 'month') {
    const m = fromKey(month), prevKey = monthKey(new Date(m.getFullYear(), m.getMonth() - 1, 1))
    const running = month === monthKey(now)
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()
    return {
      label: monthLabel(month), cmp: running ? `vs 1–${now.getDate()} last month` : 'vs last month',
      inCur: (ts: string) => monthKey(ts) === month,
      inPrev: (ts: string) => monthKey(ts) === prevKey && (!running || new Date(ts).getDate() <= now.getDate()),
      buckets: Array.from({ length: days }, (_, i) => ({ k: `${month}-${String(i + 1).padStart(2, '0')}`, label: String(i + 1), of: dayKey })),
    }
  }
  const running = year === now.getFullYear()
  const sameSpan = (ts: string) => { const t = new Date(ts); t.setFullYear(year); return !running || t <= now }
  return {
    label: String(year), cmp: running ? 'vs same part of last year' : 'vs last year',
    inCur: (ts: string) => new Date(ts).getFullYear() === year,
    inPrev: (ts: string) => new Date(ts).getFullYear() === year - 1 && sameSpan(ts),
    buckets: Array.from({ length: 12 }, (_, i) => ({ k: `${year}-${String(i + 1).padStart(2, '0')}`, label: new Date(year, i, 1).toLocaleDateString('en-IN', { month: 'narrow' }), of: monthKey })),
  }
}

// ---------- Udhar & customers ----------

export const udharBalance = (u: { amount: number; payments: { amount: number }[] }) => u.amount - u.payments.reduce((a, p) => a + p.amount, 0)

/** Empty string when valid; otherwise the message to show. */
export const phoneProblem = (phone: string) =>
  !/^\d{10}$/.test(phone) ? 'Enter a 10-digit mobile number' : !/^[6-9]/.test(phone) ? 'Indian mobile numbers start with 6–9' : ''

export const matchesCustomer = (c: { name: string; phone: string }, q: string) => {
  const s = q.trim().toLowerCase()
  return !s || c.name.toLowerCase().includes(s) || c.phone.includes(s)
}

// ---------- Excel / CSV import (checked again on the server) ----------

export interface ImportProblem { line: number; reason: string }

/** `records`: one object per sheet row keyed by lower-case header. Line numbers count the header as line 1. */
export function parseImport(records: Record<string, string>[], cats: Category[]) {
  const ok: ImportRow[] = [], problems: ImportProblem[] = []
  const catNames = new Set(cats.map((c) => c.name.toLowerCase()))
  const whole = (v: string | undefined) => (v && /^\d+$/.test(v.trim()) ? Number(v) : NaN)
  records.forEach((r, i) => {
    const line = i + 2
    const name = (r.name ?? '').trim(), category = (r.category ?? '').trim()
    const qty = whole(r.qty), price = whole(r.price), cost = whole(r.cost), min = r.min?.trim() ? whole(r.min) : cost
    const code = (r.code ?? '').trim().toUpperCase()
    const reason =
      !name ? 'name is empty'
      : !catNames.has(category.toLowerCase()) ? `category “${category}” doesn't exist`
      : isNaN(qty) ? `qty “${r.qty ?? ''}” is not a whole number`
      : isNaN(price) ? `price “${r.price ?? ''}” is not a whole number`
      : isNaN(cost) ? `cost “${r.cost ?? ''}” is not a whole number`
      : isNaN(min) ? `min “${r.min}” is not a whole number`
      : code && !/^[A-Z0-9]{2,4}$/.test(code) ? `code “${code}” must be 2–4 letters or digits`
      : ''
    if (reason) problems.push({ line, reason })
    else ok.push({ name, category, fits: (r.fits ?? '').trim(), location: (r.location ?? '').trim(), qty, price, cost, min, code })
  })
  return { ok, problems }
}
