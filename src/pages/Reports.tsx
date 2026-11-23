import { useMemo, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, IndianRupee, Percent, Receipt, ShoppingCart, TrendingUp, Wallet } from 'lucide-react'
import { summarize, useDB } from '../lib/db'
import { addDays, dayKey, fmtDay, fmtMonth, monthKey, number, rupee, rupeeShort, startOfDay } from '../lib/format'
import { inRange, periodRange, PERIODS, type Period } from '../lib/period'
import { Card, PageHeader, Segmented, StatCard } from '../components/ui'
import { axisProps, Legend, MoneyTooltip, useChartTheme } from '../components/charts'
import type { LedgerEntry } from '../types'

export default function Reports() {
  const db = useDB()
  const t = useChartTheme()
  const [period, setPeriod] = useState<Period>('month')
  const [custom, setCustom] = useState({ from: dayKey(addDays(new Date(), -30)), to: dayKey(new Date()) })
  const range = periodRange(period, custom)

  const r = useMemo(() => {
    const entries = db.ledger.filter((e) => inRange(e.date, range))
    const s = summarize(entries)

    // Daily series across the range
    const daily: { key: string; Sales: number; Profit: number }[] = []
    const byDay = new Map<string, LedgerEntry[]>()
    entries.forEach((e) => byDay.set(dayKey(e.date), [...(byDay.get(dayKey(e.date)) ?? []), e]))
    for (let d = new Date(range[0]); dayKey(d) <= range[1]; d = addDays(d, 1)) {
      const x = summarize(byDay.get(dayKey(d)) ?? [])
      daily.push({ key: dayKey(d), Sales: x.revenue, Profit: x.profit })
    }

    // Last 12 months (independent of filter)
    const months: { key: string; Sales: number; 'Net profit': number }[] = []
    const base = startOfDay()
    for (let i = 11; i >= 0; i--) {
      const k = monthKey(new Date(base.getFullYear(), base.getMonth() - i, 1))
      const x = summarize(db.ledger.filter((e) => monthKey(e.date) === k))
      months.push({ key: k, Sales: x.revenue, 'Net profit': x.net })
    }

    // By category
    const cat = new Map<string, { revenue: number; cost: number; qty: number }>()
    const items = new Map<string, { name: string; qty: number; revenue: number }>()
    entries.filter((e) => e.type === 'sale' || e.type === 'repair').forEach((e) =>
      e.items.forEach((i) => {
        const c = cat.get(i.category) ?? { revenue: 0, cost: 0, qty: 0 }
        c.revenue += i.price * i.qty; c.cost += i.cost * i.qty; c.qty += i.qty
        cat.set(i.category, c)
        if (e.type === 'sale') {
          const k = i.productId ?? i.name
          const it = items.get(k) ?? { name: i.name, qty: 0, revenue: 0 }
          it.qty += i.qty; it.revenue += i.price * i.qty
          items.set(k, it)
        }
      }),
    )
    const cats = [...cat.entries()].map(([name, v]) => ({ name, ...v, profit: v.revenue - v.cost })).sort((a, b) => b.revenue - a.revenue)
    // Donut: top 7 + Other (palette has 8 fixed slots)
    const donut = cats.slice(0, 7).map((c) => ({ name: c.name, value: c.revenue }))
    const rest = cats.slice(7).reduce((s2, c) => s2 + c.revenue, 0)
    if (rest > 0) donut.push({ name: 'Other', value: rest })

    const top = [...items.values()].sort((a, b) => b.qty - a.qty).slice(0, 10).map((x) => ({ ...x, short: x.name.length > 34 ? x.name.slice(0, 32) + '…' : x.name }))

    // Expenses breakdown
    const exp = new Map<string, number>()
    entries.filter((e) => e.type === 'expense').forEach((e) => e.items.forEach((i) => exp.set(i.name, (exp.get(i.name) ?? 0) + i.price * i.qty)))
    const expenses = [...exp.entries()].sort((a, b) => b[1] - a[1])

    return { entries, s, daily, months, cats, donut, top, expenses }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.ledger, range[0], range[1]])

  const { s } = r
  const margin = s.revenue ? Math.round((s.profit / s.revenue) * 100) : 0
  const upiPct = s.revenue ? Math.round((s.upi / s.revenue) * 100) : 0
  const many = r.daily.length > 31

  const exportCsv = () => {
    const rows = [['Date', 'Time', 'Type', 'Item', 'Qty', 'Price', 'Cost', 'Payment', 'Customer', 'Note']]
    r.entries.forEach((e) =>
      e.items.forEach((i) => {
        const d = new Date(e.date)
        rows.push([dayKey(d), d.toTimeString().slice(0, 5), e.type, i.name, String(i.qty), String(i.price), String(i.cost), e.payment, e.customer ?? '', e.note ?? ''])
      }),
    )
    const csv = rows.map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `ledger_${range[0]}_to_${range[1]}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Analytics" title="Reports" subtitle="How the shop is doing — sales, profit and what sells most." action={<button className="btn-ghost" onClick={exportCsv}><Download size={16} /> Export CSV</button>} />

      <div className="card space-y-3 p-3 sm:p-4">
        <Segmented value={period} onChange={setPeriod} options={PERIODS} />
        {period === 'custom' && (
          <div className="flex flex-wrap gap-2">
            <input type="date" className="input w-auto" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            <input type="date" className="input w-auto" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total sales" value={rupee(s.revenue)} icon={IndianRupee} tone="brand" hint={`${number(s.count)} bills · avg ${rupee(s.count ? s.revenue / s.count : 0)}`} />
        <StatCard label="Gross profit" value={rupee(s.profit)} icon={TrendingUp} tone="green" hint={<><Percent size={11} className="inline" /> {margin}% margin</>} />
        <StatCard label="Shop expenses" value={rupee(s.expense)} icon={Receipt} tone="rose" hint="rent, bills, salary…" />
        <StatCard label="Net profit" value={rupee(s.net)} icon={Wallet} tone="violet" hint="gross profit − expenses" />
      </div>

      <Card title={many ? 'Daily sales' : 'Daily sales & profit'} action={<Legend items={[{ label: 'Sales', color: t.sales }, { label: 'Profit', color: t.profit }]} />}>
        <div className="h-72">
          <ResponsiveContainer>
            {many ? (
              <AreaChart data={r.daily} margin={{ left: -10, right: 4, top: 8 }}>
                <defs>
                  <linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.sales} stopOpacity={0.25} /><stop offset="1" stopColor={t.sales} stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={t.grid} />
                <XAxis dataKey="key" {...axisProps(t.axis)} tickFormatter={(k) => fmtDay(k).split(', ')[1] ?? k} minTickGap={24} />
                <YAxis {...axisProps(t.axis)} tickFormatter={rupeeShort} width={52} />
                <Tooltip cursor={{ stroke: t.axis, strokeDasharray: 3 }} content={<MoneyTooltip labelFmt={fmtDay} />} />
                <Area type="monotone" dataKey="Sales" stroke={t.sales} strokeWidth={2} fill="url(#gs)" activeDot={{ r: 4, stroke: t.surface, strokeWidth: 2 }} />
                <Area type="monotone" dataKey="Profit" stroke={t.profit} strokeWidth={2} fill="none" activeDot={{ r: 4, stroke: t.surface, strokeWidth: 2 }} />
              </AreaChart>
            ) : (
              <BarChart data={r.daily} barGap={2} margin={{ left: -10, right: 4, top: 8 }}>
                <CartesianGrid vertical={false} stroke={t.grid} />
                <XAxis dataKey="key" {...axisProps(t.axis)} tickFormatter={(k) => fmtDay(k).split(', ')[1] ?? k} minTickGap={12} />
                <YAxis {...axisProps(t.axis)} tickFormatter={rupeeShort} width={52} />
                <Tooltip cursor={{ fill: t.cursor }} content={<MoneyTooltip labelFmt={fmtDay} />} />
                <Bar dataKey="Sales" fill={t.sales} radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="Profit" fill={t.profit} radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2" title="Sales by category">
          <div className="relative h-56">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={r.donut} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={1} stroke={t.surface} strokeWidth={2}>
                  {r.donut.map((d, i) => <Cell key={d.name} fill={t.pal[i]} />)}
                </Pie>
                <Tooltip content={<MoneyTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div><p className="muted text-xs">Total</p><p className="text-lg font-extrabold">{rupeeShort(s.revenue)}</p></div>
            </div>
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {r.donut.map((d, i) => (
              <li key={d.name} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: t.pal[i] }} />
                <span className="truncate text-slate-600 dark:text-slate-300">{d.name}</span>
                <span className="ml-auto font-semibold tabular-nums">{s.revenue ? Math.round((d.value / s.revenue) * 100) : 0}%</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="lg:col-span-3" title="Top 10 selling items (pieces)">
          <div style={{ height: Math.max(220, r.top.length * 30) }}>
            <ResponsiveContainer>
              <BarChart data={r.top} layout="vertical" margin={{ left: 0, right: 28, top: 0 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="short" width={190} {...axisProps(t.axis)} />
                <Tooltip
                  cursor={{ fill: t.cursor }}
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-xl dark:border-white/10 dark:bg-slate-900">
                        <p className="font-semibold">{payload[0].payload.name}</p>
                        <p>{payload[0].payload.qty} pcs · {rupee(payload[0].payload.revenue)}</p>
                      </div>
                    ) : null
                  }
                />
                <Bar dataKey="qty" fill={t.sales} radius={[0, 4, 4, 0]} maxBarSize={18} label={{ position: 'right', fill: t.axis, fontSize: 11 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Last 12 months" action={<Legend items={[{ label: 'Sales', color: t.sales }, { label: 'Net profit', color: t.profit }]} />}>
        <div className="h-64">
          <ResponsiveContainer>
            <BarChart data={r.months} barGap={2} margin={{ left: -10, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} stroke={t.grid} />
              <XAxis dataKey="key" {...axisProps(t.axis)} tickFormatter={fmtMonth} />
              <YAxis {...axisProps(t.axis)} tickFormatter={rupeeShort} width={52} />
              <Tooltip cursor={{ fill: t.cursor }} content={<MoneyTooltip labelFmt={fmtMonth} />} />
              <Bar dataKey="Sales" fill={t.sales} radius={[4, 4, 0, 0]} maxBarSize={30} />
              <Bar dataKey="Net profit" fill={t.profit} radius={[4, 4, 0, 0]} maxBarSize={30} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Profit by category">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr><th className="py-2">Category</th><th className="text-right">Pcs</th><th className="text-right">Sales</th><th className="text-right">Profit</th><th className="w-36 pl-4">Margin</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {r.cats.map((c) => {
                  const m = c.revenue ? Math.round((c.profit / c.revenue) * 100) : 0
                  return (
                    <tr key={c.name}>
                      <td className="py-2 font-medium">{c.name}</td>
                      <td className="text-right tabular-nums">{c.qty}</td>
                      <td className="text-right tabular-nums">{rupee(c.revenue)}</td>
                      <td className="text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{rupee(c.profit)}</td>
                      <td className="pl-4">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full" style={{ width: `${m}%`, background: t.profit }} /></div>
                          <span className="w-9 text-right text-xs tabular-nums">{m}%</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Cash vs UPI">
            <div className="flex h-3 overflow-hidden rounded-full">
              <div style={{ width: `${upiPct}%`, background: t.pal[0] }} />
              <div className="ml-0.5 flex-1" style={{ background: t.pal[3] }} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div><p className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: t.pal[0] }} /> UPI · {upiPct}%</p><p className="font-bold">{rupee(s.upi)}</p></div>
              <div><p className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: t.pal[3] }} /> Cash · {100 - upiPct}%</p><p className="font-bold">{rupee(s.cash)}</p></div>
            </div>
          </Card>
          <Card title="Where money went">
            <ul className="space-y-2 text-sm">
              {r.expenses.map(([name, amt]) => (
                <li key={name} className="flex justify-between"><span className="text-slate-600 dark:text-slate-300">{name}</span><b className="tabular-nums">{rupee(amt)}</b></li>
              ))}
              <li className="flex justify-between border-t border-slate-100 pt-2 dark:border-white/5"><span className="text-slate-600 dark:text-slate-300"><ShoppingCart size={13} className="mr-1 inline" />Stock bought from market</span><b className="tabular-nums">{rupee(s.purchase)}</b></li>
              {r.expenses.length === 0 && s.purchase === 0 && <li className="muted">No expenses in this period</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}

