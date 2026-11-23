import { useMemo, useState } from 'react'
import { BookOpen, ChevronDown, HandCoins, Plus, Receipt, ShoppingCart, Trash2, Truck, Wrench, type LucideIcon } from 'lucide-react'
import type { EntryType, LedgerEntry, PaymentMode } from '../types'
import { deleteEntry, entryTotals, summarize, useDB } from '../lib/db'
import { addDays, dayKey, fmtDay, fmtTime, rupee } from '../lib/format'
import { inRange, periodRange, PERIODS, type Period } from '../lib/period'
import { Badge, Empty, PageHeader, Portal, Segmented, type BadgeTone } from '../components/ui'
import { EntryForm } from '../components/forms'

const TYPES: Record<EntryType, { label: string; icon: LucideIcon; tone: BadgeTone; cls: string }> = {
  sale: { label: 'Sale', icon: ShoppingCart, tone: 'green', cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' },
  repair: { label: 'Repair', icon: Wrench, tone: 'blue', cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300' },
  advance: { label: 'Advance', icon: HandCoins, tone: 'violet', cls: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300' },
  expense: { label: 'Expense', icon: Receipt, tone: 'rose', cls: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' },
  purchase: { label: 'Stock bought', icon: Truck, tone: 'amber', cls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300' },
}

export default function Ledger() {
  const db = useDB()
  const [period, setPeriod] = useState<Period>('week')
  const [custom, setCustom] = useState({ from: dayKey(addDays(new Date(), -30)), to: dayKey(new Date()) })
  const [types, setTypes] = useState<EntryType[]>([])
  const [pay, setPay] = useState<PaymentMode | 'all'>('all')
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  const range = periodRange(period, custom)
  const entries = useMemo(
    () => db.ledger.filter((e) => inRange(e.date, range) && (!types.length || types.includes(e.type)) && (pay === 'all' || e.payment === pay)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.ledger, range[0], range[1], types, pay],
  )
  const s = summarize(entries)

  const days = useMemo(() => {
    const m = new Map<string, LedgerEntry[]>()
    entries.forEach((e) => {
      const k = dayKey(e.date)
      m.set(k, [...(m.get(k) ?? []), e])
    })
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [entries])

  return (
    <div>
      <PageHeader
        eyebrow="Khata"
        title="Ledger"
        subtitle="Your digital diary — every sale, repair, advance and expense."
        action={<button className="btn-primary hidden lg:inline-flex" onClick={() => setOpen(true)}><Plus size={16} /> New entry</button>}
      />

      <div className="card mb-4 space-y-3 p-3 sm:p-4">
        <Segmented value={period} onChange={setPeriod} options={PERIODS} />
        {period === 'custom' && (
          <div className="flex flex-wrap gap-2">
            <input type="date" className="input w-auto" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            <input type="date" className="input w-auto" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </div>
        )}
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {(Object.keys(TYPES) as EntryType[]).map((t) => {
            const on = types.includes(t)
            const I = TYPES[t].icon
            return (
              <button key={t} className={on ? 'chip-on' : 'chip-off'} onClick={() => setTypes(on ? types.filter((x) => x !== t) : [...types, t])}>
                <I size={14} /> {TYPES[t].label}
              </button>
            )
          })}
          <span className="mx-1 w-px shrink-0 bg-slate-200 dark:bg-white/10" />
          {(['all', 'cash', 'upi'] as const).map((p) => (
            <button key={p} className={pay === p ? 'chip-on' : 'chip-off'} onClick={() => setPay(p)}>{p === 'all' ? 'Cash + UPI' : p.toUpperCase()}</button>
          ))}
        </div>
      </div>

      {/* Summary strip */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Mini label="Sales" value={rupee(s.revenue)} />
        <Mini label="Cost of goods" value={rupee(s.cost)} />
        <Mini label="Gross profit" value={rupee(s.profit)} accent="text-emerald-600 dark:text-emerald-400" />
        <Mini label="Expenses" value={rupee(s.expense)} accent="text-rose-600 dark:text-rose-400" />
        <Mini label="Net profit" value={rupee(s.net)} accent={s.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'} />
        <Mini label="Advances taken" value={rupee(s.advance)} accent="text-violet-600 dark:text-violet-400" />
      </div>

      <div className="space-y-4">
        {days.map(([day, list]) => {
          const d = summarize(list)
          return (
            <section key={day} className="card overflow-hidden">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 dark:border-white/5 dark:bg-white/[.03]">
                <p className="font-bold">{day === dayKey(new Date()) ? 'Today' : fmtDay(day)}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sales <b className="text-slate-900 dark:text-white">{rupee(d.revenue)}</b> · Profit <b className="text-emerald-600 dark:text-emerald-400">{rupee(d.profit)}</b>
                  {d.expense > 0 && <> · Exp <b className="text-rose-600 dark:text-rose-400">{rupee(d.expense)}</b></>}
                </p>
              </header>
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {list.map((e) => <Row key={e.id} e={e} open={expanded === e.id} onToggle={() => setExpanded(expanded === e.id ? null : e.id)} />)}
              </ul>
            </section>
          )
        })}
        {days.length === 0 && <div className="card"><Empty icon={BookOpen} title="No entries in this period">Tap “New entry” to add a sale, repair or expense.</Empty></div>}
      </div>

      {/* Mobile floating add */}
      <Portal>
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-28 right-5 z-40 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 via-violet-600 to-fuchsia-500 text-white shadow-glow lg:hidden"
          aria-label="New entry"
        >
          <Plus size={26} />
        </button>
      </Portal>

      {open && <EntryForm open onClose={() => setOpen(false)} />}
    </div>
  )
}

function Mini({ label, value, accent = '' }: { label: string; value: string; accent?: string }) {
  return (
    <div className="card px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-lg font-extrabold tabular-nums ${accent}`}>{value}</p>
    </div>
  )
}

function Row({ e, open, onToggle }: { e: LedgerEntry; open: boolean; onToggle: () => void }) {
  const t = TYPES[e.type]
  const x = entryTotals(e)
  const out = e.type === 'expense' || e.type === 'purchase'
  const title = e.items[0]?.name + (e.items.length > 1 ? ` + ${e.items.length - 1} more` : '')
  return (
    <li>
      <button onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50/60 dark:hover:bg-white/[.02]">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${t.cls}`}><t.icon size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="muted truncate text-xs">
            {fmtTime(e.date)} · {t.label}{e.customer ? ` · ${e.customer}` : ''} · {e.payment.toUpperCase()}
          </p>
        </div>
        <div className="text-right">
          <p className={`font-bold tabular-nums ${out ? 'text-rose-600 dark:text-rose-400' : ''}`}>{out ? '−' : '+'}{rupee(x.amount)}</p>
          {x.profit > 0 && <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">profit {rupee(x.profit)}</p>}
        </div>
        <ChevronDown size={16} className={`shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-2 bg-slate-50/60 px-4 pb-4 pt-1 text-sm dark:bg-white/[.02]">
          <table className="w-full text-xs">
            <thead className="text-slate-500"><tr><th className="py-1 text-left font-semibold">Item</th><th className="text-right">Qty</th><th className="text-right">Price</th>{x.revenue > 0 && <th className="text-right">Cost</th>}</tr></thead>
            <tbody>
              {e.items.map((i, k) => (
                <tr key={k}><td className="py-1 pr-2">{i.name}</td><td className="text-right">{i.qty}</td><td className="text-right">{rupee(i.price)}</td>{x.revenue > 0 && <td className="text-right">{rupee(i.cost)}</td>}</tr>
              ))}
            </tbody>
          </table>
          {e.note && <p className="muted text-xs">📝 {e.note}</p>}
          <div className="flex items-center justify-between">
            <Badge tone={t.tone}>{t.label}</Badge>
            <button className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600" onClick={() => { if (confirm('Delete this entry?')) deleteEntry(e.id) }}>
              <Trash2 size={13} /> Delete entry
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
