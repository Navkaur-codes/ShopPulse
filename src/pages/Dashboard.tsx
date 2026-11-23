import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowRight, ArrowUpRight, ArrowDownRight, ClipboardList, ClipboardPlus, IndianRupee, Plus, Receipt, Search, TrendingUp } from 'lucide-react'
import { stockStatus, summarize, useDB } from '../lib/db'
import { addDays, dayKey, fmtDate, fmtDay, monthKey, rupee, rupeeShort, startOfDay } from '../lib/format'
import { Badge, Card, CatTile, StatCard, StockMeter } from '../components/ui'
import { axisProps, Legend, MoneyTooltip, useChartTheme } from '../components/charts'
import { EntryForm, PreOrderForm } from '../components/forms'

export default function Dashboard() {
  const db = useDB()
  const t = useChartTheme()
  const [entry, setEntry] = useState<null | 'sale' | 'expense'>(null)
  const [preorderOpen, setPreorderOpen] = useState(false)

  const data = useMemo(() => {
    const today = dayKey(new Date())
    const thisMonth = monthKey(new Date())
    const todayE = db.ledger.filter((e) => dayKey(e.date) === today)
    const yest = dayKey(addDays(new Date(), -1))
    const yestE = db.ledger.filter((e) => dayKey(e.date) === yest)
    const monthE = db.ledger.filter((e) => monthKey(e.date) === thisMonth)

    const last7 = Array.from({ length: 7 }, (_, i) => {
      const k = dayKey(addDays(startOfDay(), i - 6))
      const s = summarize(db.ledger.filter((e) => dayKey(e.date) === k))
      return { key: k, Sales: s.revenue, Profit: s.profit }
    })

    const sold = new Map<string, { name: string; category: string; qty: number; revenue: number }>()
    monthE.filter((e) => e.type === 'sale').forEach((e) =>
      e.items.forEach((i) => {
        const cur = sold.get(i.category) ?? { name: i.category, category: i.category, qty: 0, revenue: 0 }
        cur.qty += i.qty
        cur.revenue += i.qty * i.price
        sold.set(i.category, cur)
      }),
    )
    const top = [...sold.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5)

    const low = db.products.filter((p) => stockStatus(p) !== 'ok').sort((a, b) => a.qty - b.qty)
    const pending = db.preorders.filter((p) => p.status === 'advance' || p.status === 'bought')
    return { today: summarize(todayE), yest: summarize(yestE), month: summarize(monthE), last7, top, low, pending }
  }, [db])

  const diff = data.today.revenue - data.yest.revenue
  const greeting = (() => {
    const h = new Date().getHours()
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  })()
  const topMax = Math.max(...data.top.map((x) => x.revenue), 1)

  const actions = [
    { label: 'New sale', sub: 'Bill a customer', icon: Plus, cls: 'from-brand-600 to-violet-600', onClick: () => setEntry('sale') },
    { label: 'Find stock', sub: 'Search by model', icon: Search, cls: 'from-cyan-500 to-sky-600', to: '/stock' },
    { label: 'Pre-order', sub: 'Take an advance', icon: ClipboardPlus, cls: 'from-amber-400 to-orange-500', onClick: () => setPreorderOpen(true) },
    { label: 'Expense', sub: 'Rent, tea, bills', icon: Receipt, cls: 'from-rose-500 to-pink-600', onClick: () => setEntry('expense') },
  ]

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-[32px] bg-[#0b0e24] p-6 text-white shadow-2xl shadow-brand-900/30 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-600/90 via-violet-700/80 to-fuchsia-600/70" />
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" />
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-cyan-400/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-fuchsia-400/30 blur-3xl" />

        <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" /> {greeting} · {fmtDate(new Date())}
            </p>
            <p className="mt-5 text-sm font-medium text-white/75">Today's sales</p>
            <p className="font-display text-5xl font-extrabold tracking-tight tabular-nums sm:text-6xl">{rupee(data.today.revenue)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-white/15 px-3 py-1 font-semibold backdrop-blur">Profit {rupee(data.today.profit)}</span>
              <span className="rounded-full bg-white/15 px-3 py-1 font-semibold backdrop-blur">{data.today.count} bills</span>
              <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold ${diff >= 0 ? 'bg-emerald-400/25 text-emerald-100' : 'bg-rose-400/25 text-rose-100'}`}>
                {diff >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />} {rupee(Math.abs(diff))} vs yesterday
              </span>
            </div>
          </div>
          <PhoneArt last7={data.last7.map((d) => d.Sales)} />
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {actions.map((a) => {
          const inner = (
            <>
              <span className={`grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition group-hover:scale-110 ${a.cls}`}>
                <a.icon size={20} strokeWidth={2.4} />
              </span>
              <div className="text-left">
                <p className="text-sm font-extrabold">{a.label}</p>
                <p className="muted text-xs">{a.sub}</p>
              </div>
            </>
          )
          const cls = 'card card-hover group flex animate-fade-up items-center gap-3 p-3.5'
          return a.to ? (
            <Link key={a.label} to={a.to} className={cls}>{inner}</Link>
          ) : (
            <button key={a.label} onClick={a.onClick} className={cls}>{inner}</button>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Month sales" value={rupee(data.month.revenue)} icon={IndianRupee} tone="brand" hint={`${data.month.count} bills this month`} />
        <StatCard label="Month net profit" value={rupee(data.month.net)} icon={TrendingUp} tone="green" hint="after shop expenses" />
        <StatCard label="Pre-orders open" value={String(data.pending.length)} icon={ClipboardList} tone="amber" hint={`${rupee(data.pending.reduce((s, p) => s + p.advance, 0))} advance held`} />
        <StatCard label="Need restock" value={String(data.low.length)} icon={AlertTriangle} tone="rose" hint="low or out of stock" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Last 7 days" action={<Legend items={[{ label: 'Sales', color: t.sales }, { label: 'Profit', color: t.profit }]} />}>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={data.last7} barGap={2} margin={{ left: -10, right: 4, top: 8 }}>
                <CartesianGrid vertical={false} stroke={t.grid} />
                <XAxis dataKey="key" {...axisProps(t.axis)} tickFormatter={(k) => fmtDay(k).split(',')[0]} />
                <YAxis {...axisProps(t.axis)} tickFormatter={rupeeShort} width={52} />
                <Tooltip cursor={{ fill: t.cursor }} content={<MoneyTooltip labelFmt={fmtDay} />} />
                <Bar dataKey="Sales" fill={t.sales} radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Profit" fill={t.profit} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Best categories" action={<Link to="/reports" className="text-sm font-bold text-brand-600 dark:text-brand-300">This month</Link>}>
          <ol className="space-y-4">
            {data.top.map((p) => (
              <li key={p.name} className="flex items-center gap-3">
                <CatTile category={p.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-bold">{p.name}</span>
                    <span className="text-sm font-extrabold tabular-nums">{rupee(p.revenue)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-fuchsia-500" style={{ width: `${(p.revenue / topMax) * 100}%` }} />
                  </div>
                  <p className="muted mt-1 text-[11px]">{p.qty} pieces sold</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Needs restock" action={<Link to="/inventory?filter=low" className="inline-flex items-center gap-1 text-sm font-bold text-brand-600 dark:text-brand-300">See all <ArrowRight size={14} /></Link>}>
          <ul className="space-y-3">
            {data.low.slice(0, 5).map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <CatTile category={p.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                    <span className={`shrink-0 text-xs font-extrabold ${p.qty === 0 ? 'text-rose-500' : 'text-amber-500'}`}>{p.qty === 0 ? 'OUT' : `${p.qty} left`}</span>
                  </div>
                  <div className="mt-1.5"><StockMeter product={p} /></div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Pre-orders to complete" action={<Link to="/preorders" className="inline-flex items-center gap-1 text-sm font-bold text-brand-600 dark:text-brand-300">See all <ArrowRight size={14} /></Link>}>
          <ul className="space-y-3">
            {data.pending.slice(0, 5).map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white/50 p-2.5 dark:border-white/5 dark:bg-white/[.02]">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 font-display text-sm font-bold text-white">
                  {p.customer.split(' ').map((w) => w[0]).join('').slice(0, 2)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.itemName}</p>
                  <p className="muted text-xs">{p.customer} · due {fmtDate(p.expectedDate)}</p>
                </div>
                {p.status === 'advance' ? <Badge tone="amber" dot>To buy</Badge> : <Badge tone="blue" dot>Ready</Badge>}
              </li>
            ))}
            {data.pending.length === 0 && <li className="muted py-4 text-sm">No pending pre-orders 🎉</li>}
          </ul>
        </Card>
      </div>

      {entry && <EntryForm open initialKind={entry} onClose={() => setEntry(null)} />}
      {preorderOpen && <PreOrderForm open onClose={() => setPreorderOpen(false)} />}
    </div>
  )
}

/** Decorative phone with a mini sales chart, floating in the hero. */
function PhoneArt({ last7 }: { last7: number[] }) {
  const max = Math.max(...last7, 1)
  return (
    <div className="relative mx-auto hidden h-56 w-40 animate-float md:block">
      <div className="absolute inset-0 rotate-6 rounded-[30px] bg-white/10 backdrop-blur" />
      <div className="absolute inset-0 -rotate-3 rounded-[30px] border-[5px] border-white/80 bg-gradient-to-b from-[#141842] to-[#0b0e24] p-3 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/30" />
        <p className="text-[9px] font-semibold uppercase tracking-widest text-white/50">This week</p>
        <p className="font-display text-sm font-extrabold">{rupeeShort(last7.reduce((a, b) => a + b, 0))}</p>
        <div className="mt-3 flex h-24 items-end gap-1.5">
          {last7.map((v, i) => (
            <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-cyan-400 to-fuchsia-400" style={{ height: `${Math.max(8, (v / max) * 100)}%`, opacity: 0.55 + (i / last7.length) * 0.45 }} />
          ))}
        </div>
        <div className="mt-3 flex gap-1.5">
          <span className="h-5 flex-1 rounded-lg bg-white/10" />
          <span className="h-5 w-8 rounded-lg bg-emerald-400/70" />
        </div>
      </div>
    </div>
  )
}
