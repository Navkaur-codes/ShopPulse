import type { PeriodData } from '../../contracts'
import type { Tone } from '../../components/ui'
import { dayKey } from '../../lib/format'
import { billKind, saleTotal } from '../../lib/logic'

/** One ledger line. Money in is positive, money out (expenses) negative. */
export interface Entry { ts: string; kind: string; tone: Tone; text: string; amt: number }

/** A delivered pre-order's advance shows on its own day, so its sale counts only the balance. */
export function ledgerEntries(d: PeriodData): Entry[] {
  return [
    ...d.sales.map((s): Entry => ({
      ts: s.ts, kind: s.pay === 'udhar' ? `${billKind(s)} · udhar` : billKind(s), tone: s.pay === 'udhar' ? 'bad' : 'neutral',
      text: `${s.lines.map((l) => l.name).join(' + ')}${s.advance ? ' · balance after advance' : ''} · ${s.workerName} · ${s.customerName ?? 'Walk-in'}`,
      amt: saleTotal(s) - s.advance,
    })),
    ...d.expenses.map((e): Entry => ({ ts: e.ts, kind: 'Expense', tone: 'warn', text: `${e.label} · ${e.by}`, amt: -e.amount })),
    ...d.udharPayments.map((p): Entry => ({ ts: p.ts, kind: 'Udhar paid', tone: 'ok', text: `${p.customerName} · ${p.by}`, amt: p.amount })),
    ...d.advances.map((p): Entry => ({ ts: p.ts, kind: 'Advance', tone: 'accent', text: `${p.item} · ${p.customerName}`, amt: p.amount })),
  ].sort((a, b) => b.ts.localeCompare(a.ts))
}

/** Entries grouped by local day (newest first), with money in and out. */
export function byDay(entries: Entry[]) {
  const days = [...new Set(entries.map((e) => dayKey(e.ts)))]
  return days.map((day) => {
    const es = entries.filter((e) => dayKey(e.ts) === day)
    return {
      day, entries: es,
      in: es.filter((e) => e.amt > 0).reduce((a, e) => a + e.amt, 0),
      out: es.filter((e) => e.amt < 0).reduce((a, e) => a - e.amt, 0),
    }
  })
}
