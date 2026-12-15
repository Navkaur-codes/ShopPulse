import { useState } from 'react'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import type { Category, Item, LineKind, OwnerSale, PeriodData } from '../../contracts'
import { api, useData } from '../../ports'
import { useApp } from '../../components/state'
import { Btn, Card, CategoryFilter, Empty, IconBtn, Label, Loading, Money, Row, Section, Segmented, StatTile, cx } from '../../components/ui'
import { SaleLineRow } from '../../components/SaleLineRow'
import { addDays, dayKey, fromKey, monthKey, rupees, rupeesShort, time } from '../../lib/format'
import { download, toCsv } from '../../lib/csv'
import { KIND_LABEL, belowMin, byKind, lineProfit, lineTotal, periodOf, repairsByCode, saleTotal, summarize, type Period } from '../../lib/logic'
import { groupSum, inCategory, linesOf, loadRange, udharFlow } from './analytics'

const KINDS: LineKind[] = ['stock', 'repair', 'spot', 'preorder']

export default function AnalyticsPage() {
  const [tab, setTab] = useState<Period>('day')
  const [day, setDay] = useState(dayKey(new Date()))
  const [month, setMonth] = useState(monthKey(new Date()))
  const [year, setYear] = useState(new Date().getFullYear())
  const [cat, setCat] = useState('')
  const range = loadRange(tab, day, month, year)
  const period = useData(() => api.owner.period(range.from, range.to), [range.from, range.to])
  const catalog = useData(() => Promise.all([api.catalog.items(), api.catalog.categories()]))

  const step = (n: number) => {
    if (tab === 'day') setDay(dayKey(addDays(fromKey(day), n)))
    else if (tab === 'month') { const m = fromKey(month); setMonth(monthKey(new Date(m.getFullYear(), m.getMonth() + n, 1))) }
    else setYear(year + n)
  }
  const atLatest = tab === 'day' ? day >= dayKey(new Date()) : tab === 'month' ? month >= monthKey(new Date()) : year >= new Date().getFullYear()
  const openBucket = (k: string) => { if (tab === 'month') { setDay(k); setTab('day') } else if (tab === 'year') { setMonth(k); setTab('month') } }

  return (
    <div>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'day', label: 'Day' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
      <div className="mt-3 flex items-center gap-1">
        <IconBtn label="Previous" onClick={() => step(-1)}><ChevronLeft size={22} /></IconBtn>
        <div className="flex-1 text-center font-semibold">
          {tab === 'day' && <input type="date" aria-label="Pick date" className="inp text-center" value={day} max={dayKey(new Date())} onChange={(e) => e.target.value && setDay(e.target.value)} />}
          {tab === 'month' && <input type="month" aria-label="Pick month" className="inp text-center" value={month} max={monthKey(new Date())} onChange={(e) => e.target.value && setMonth(e.target.value)} />}
          {tab === 'year' && year}
        </div>
        <IconBtn label="Next" onClick={() => !atLatest && step(1)}><ChevronRight size={22} className={cx(atLatest && 'opacity-30')} /></IconBtn>
      </div>
      {catalog.data && <div className="mt-3"><CategoryFilter cats={catalog.data[1]} cat={cat} onChange={setCat} /></div>}
      {period.data && catalog.data
        ? <Report data={period.data} items={catalog.data[0]} cats={catalog.data[1]} cat={cat} p={periodOf(tab, day, month, year)} tab={tab} day={day} onBucket={openBucket} />
        : <Loading error={period.error ?? catalog.error} />}
    </div>
  )
}

interface ReportProps { data: PeriodData; items: Item[]; cats: Category[]; cat: string; p: ReturnType<typeof periodOf>; tab: Period; day: string; onBucket: (k: string) => void }

function Report({ data, items, cats, cat, p, tab, day, onBucket }: ReportProps) {
  const { hide } = useApp()
  const sales = inCategory(data.sales, items, cat)
  const cur = sales.filter((s) => p.inCur(s.ts)), prev = sales.filter((s) => p.inPrev(s.ts))
  const a = summarize(cur), b = summarize(prev)
  // Expenses aren't split by category, so they're left out when a category filter is on.
  const expenses = (inP: (ts: string) => boolean) => (cat ? 0 : data.expenses.filter((e) => inP(e.ts)).reduce((s, e) => s + e.amount, 0))
  const exp = expenses(p.inCur), prevExp = expenses(p.inPrev)
  const chart = p.buckets.map((bk) => ({ k: bk.k, label: bk.label, v: cur.filter((s) => bk.of(s.ts) === bk.k).reduce((t, s) => t + saleTotal(s), 0) }))
  const kinds = byKind(cur)
  const repairs = repairsByCode(cur)
  const top = groupSum(cur, (l) => l.name + (l.code ? ` (${l.code})` : '')).slice(0, 6)
  const catName = new Map(cats.map((c) => [c.id, c.name])), itemCat = new Map(items.map((i) => [i.id, i.categoryId]))
  const byCat = groupSum(cur, (l) => (l.itemId && catName.get(itemCat.get(l.itemId) ?? '')) || KIND_LABEL[l.kind])

  const exportCsv = () => {
    const rows = [['date', 'time', 'type', 'item', 'code', 'qty', 'price', 'profit', 'worker', 'customer', 'payment'],
      ...linesOf(cur).map(({ s, l }) => [dayKey(s.ts), time(s.ts), KIND_LABEL[l.kind], l.name, l.code ?? '', l.qty, l.price, lineProfit(l), s.workerName, s.customerName ?? 'Walk-in', s.pay])]
    download(`sales-${p.label.replace(/\W+/g, '-')}.csv`, toCsv(rows), 'text/csv')
  }

  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <StatTile label="Sales" value={a.sales} prev={b.sales} sub={p.cmp} />
        <StatTile label="Profit" value={a.profit} prev={b.profit} sub={p.cmp} />
        <StatTile label="Expenses" value={exp} sub={cat ? 'not split by category' : undefined} />
        <StatTile label="Net profit" value={a.profit - exp} prev={b.profit - prevExp} sub={p.cmp} tone={a.profit - exp < 0 ? 'bad' : undefined} />
      </div>
      <Card className="mt-3 grid grid-cols-4 gap-2 p-3 text-center">
        <div><Label>Bills</Label><div className="font-semibold num">{a.bills}</div></div>
        <div><Label>Cash</Label><Money v={a.cash} short className="font-semibold" /></div>
        <div><Label>UPI</Label><Money v={a.upi} short className="font-semibold" /></div>
        <div><Label>Udhar</Label><Money v={a.udhar} short className="font-semibold text-bad" /></div>
      </Card>
      {!cat && (
        <Card className="mt-3 grid grid-cols-2 gap-3 p-3 text-center">
          {KINDS.map((k) => <div key={k}><Label>{KIND_LABEL[k]}</Label><Money v={kinds[k].sales} short className="font-semibold" /><div className="text-xs text-ok">profit <Money v={kinds[k].profit} short /></div></div>)}
        </Card>
      )}

      <Section title={tab === 'day' ? 'Sales by hour' : tab === 'month' ? 'Sales per day · tap a bar' : 'Sales per month · tap a bar'}>
        <Card className={cx('h-48 p-3', hide && 'hide-amt')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--line)' }} tick={{ fill: 'var(--muted)', fontSize: 11 }} interval={tab === 'month' ? 4 : 0} />
              <Tooltip cursor={{ fill: 'var(--accent-soft)' }} formatter={(v: number) => [rupees(v), 'Sales']}
                contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--ink)' }} />
              <Bar dataKey="v" fill="var(--accent)" radius={[4, 4, 0, 0]} cursor={tab === 'day' ? undefined : 'pointer'} onClick={(e: { k?: string }) => e.k && onBucket(e.k)} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </Section>

      {tab === 'day' && <DayDetail cur={cur} data={data} day={day} showMoneyFlow={!cat} />}

      {!cat && (
        <Section title={`Repairs by code (${repairs.reduce((t, r) => t + r.count, 0)})`}>
          {repairs.length ? (
            <Card>
              {repairs.map((r) => <Row key={r.code} title={<><b className="num">{r.code}</b> · {r.name}</>} sub={<>{r.count} done · profit <Money v={r.profit} /></>} right={<Money v={r.sales} className="font-semibold" />} />)}
              <Row title="All repairs" sub={<>profit <Money v={kinds.repair.profit} /></>} right={<Money v={kinds.repair.sales} className="font-semibold" />} />
            </Card>
          ) : <Empty text="No repairs in this period." />}
        </Section>
      )}

      <Section title="Top items">
        {top.length ? <Card>{top.map(([name, v]) => <Row key={name} title={name} right={<Money v={v} className="font-semibold" />} />)}</Card> : <Empty text="No sales in this period." />}
      </Section>

      <Section title="By category">
        <Card className={cx('space-y-2.5 p-4', hide && 'hide-amt')}>
          {byCat.map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between text-sm"><span>{k}</span><span className="num font-medium">{rupeesShort(v)}</span></div>
              <div className="mt-1 h-2 rounded-full bg-page"><div className="h-2 rounded-full bg-accent" style={{ width: `${(v / byCat[0][1]) * 100}%` }} /></div>
            </div>
          ))}
          {!byCat.length && <div className="text-muted">No sales.</div>}
        </Card>
      </Section>

      <Btn block className="mt-6" onClick={exportCsv}><Download size={18} />Export CSV</Btn>
    </>
  )
}

function DayDetail({ cur, data, day, showMoneyFlow }: { cur: OwnerSale[]; data: PeriodData; day: string; showMoneyFlow: boolean }) {
  const list = linesOf(cur)
  const exps = data.expenses.filter((e) => dayKey(e.ts) === day)
  const flow = udharFlow(cur, data.udharPayments.filter((x) => dayKey(x.ts) === day))
  return (
    <>
      <Section title={`Everything sold (${list.length})`}>
        {list.length ? (
          <>
            <Card className="md:hidden">{list.map(({ s, l }, i) => <SaleLineRow key={i} s={s} l={l} />)}</Card>
            <Card className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="text-left text-[13px] text-muted"><tr className="border-b border-line">{['Time', 'Item', 'Code', 'Qty', 'Sold at', 'Profit', 'Worker', 'Customer', 'Pay'].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {list.map(({ s, l }, i) => (
                    <tr key={i} className={cx('border-b border-line last:border-0', belowMin(l) && 'bg-badsoft')}>
                      <td className="px-3 py-2.5 num">{time(s.ts)}</td><td className="px-3 py-2.5">{l.name}</td><td className="px-3 py-2.5 num">{l.code ?? '—'}</td>
                      <td className="px-3 py-2.5 num">{l.qty}</td><td className="px-3 py-2.5"><Money v={lineTotal(l)} /></td>
                      <td className="px-3 py-2.5"><Money v={lineProfit(l)} className={lineProfit(l) < 0 ? 'text-bad' : 'text-ok'} /></td>
                      <td className="px-3 py-2.5">{s.workerName}</td><td className="px-3 py-2.5">{s.customerName ?? 'Walk-in'}</td><td className="px-3 py-2.5 uppercase">{s.pay}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <p className="mt-2 text-[13px] text-muted">Red rows were sold below the minimum price.</p>
          </>
        ) : <Empty text="Nothing sold on this day." />}
      </Section>
      {showMoneyFlow && (
        <div className="grid gap-x-3 md:grid-cols-2">
          <Section title="Expenses">
            <Card>{exps.length ? exps.map((e) => <Row key={e.id} title={e.label} sub={e.by} right={<Money v={e.amount} className="font-semibold" />} />) : <div className="p-4 text-muted">No expenses.</div>}</Card>
          </Section>
          <Section title="Udhar">
            <Card>
              <Row title="Given" right={<Money v={flow.given} className="font-semibold text-bad" />} />
              <Row title="Collected" right={<Money v={flow.collected} className="font-semibold text-ok" />} />
            </Card>
          </Section>
        </div>
      )}
    </>
  )
}
