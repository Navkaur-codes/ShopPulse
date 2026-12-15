import type { Sale } from '../../contracts'
import { saleTotal } from '../../lib/logic'

/** The worker's own day: bill count, items, total billed and the split by payment. No cost or profit. */
export function dayTotals(sales: Sale[]) {
  const t = { bills: sales.length, items: 0, sales: 0, cash: 0, upi: 0, udhar: 0 }
  for (const s of sales) {
    const v = saleTotal(s)
    t.sales += v
    t[s.pay] += v
    for (const l of s.lines) t.items += l.qty
  }
  return t
}
