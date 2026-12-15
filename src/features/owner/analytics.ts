import type { Item, OwnerLine, OwnerSale, PeriodData } from '../../contracts'
import { fromKey } from '../../lib/format'
import { lineTotal, saleTotal, type Period } from '../../lib/logic'

/** ISO bounds to load for a period: the one before it (for the comparison) through the end of this one. */
export function loadRange(tab: Period, day: string, month: string, year: number) {
  if (tab === 'day') {
    const d = fromKey(day)
    return span(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1), new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1))
  }
  if (tab === 'month') {
    const m = fromKey(month)
    return span(new Date(m.getFullYear(), m.getMonth() - 1, 1), new Date(m.getFullYear(), m.getMonth() + 1, 1))
  }
  return span(new Date(year - 1, 0, 1), new Date(year + 1, 0, 1))
}
const span = (from: Date, to: Date) => ({ from: from.toISOString(), to: to.toISOString() })

/** Keeps only the lines of one category (`''` = all). Repair, on-spot and pre-order lines have no category. */
export function inCategory(sales: OwnerSale[], items: Item[], cat: string): OwnerSale[] {
  if (!cat) return sales
  const ids = new Set(items.filter((i) => i.categoryId === cat).map((i) => i.id))
  return sales.map((s) => ({ ...s, lines: s.lines.filter((l) => l.itemId !== null && ids.has(l.itemId)) })).filter((s) => s.lines.length)
}

/** Every line with its bill, newest first. */
export const linesOf = (sales: OwnerSale[]) =>
  sales.flatMap((s) => s.lines.map((l) => ({ s, l }))).sort((a, b) => b.s.ts.localeCompare(a.s.ts))

/** Sums `value` per key, biggest first. */
export function groupSum(sales: OwnerSale[], key: (l: OwnerLine) => string) {
  const m = new Map<string, number>()
  for (const s of sales) for (const l of s.lines) m.set(key(l), (m.get(key(l)) ?? 0) + lineTotal(l))
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

/** Udhar given (the unpaid part of udhar bills) and collected, for the sales and payments passed in. */
export function udharFlow(sales: OwnerSale[], payments: PeriodData['udharPayments']) {
  return {
    given: sales.filter((s) => s.pay === 'udhar').reduce((a, s) => a + saleTotal(s) - s.advance, 0),
    collected: payments.reduce((a, p) => a + p.amount, 0),
  }
}
