import { useState } from 'react'
import { LogOut, Plus } from 'lucide-react'
import { api, useData } from '../../ports'
import { dateLong, rupees, time } from '../../lib/format'
import { useApp, useSession } from '../../components/state'
import { Btn, Card, Empty, Label, Loading, Money, Row, Section, StatTile } from '../../components/ui'
import { SaleLineRow } from '../../components/SaleLineRow'
import { ExpenseSheet } from '../../components/sheets'
import { dayTotals } from './day'

export default function MyDayPage() {
  const { signOut } = useApp()
  const session = useSession()
  const { data, error } = useData(() => api.bills.myDay())
  const [adding, setAdding] = useState(false)
  const sales = data && [...data.sales].sort((a, b) => b.ts.localeCompare(a.ts))
  const t = sales && dayTotals(sales)
  return (
    <div>
      <div className="mb-3"><Label>{session.name} · {dateLong(new Date())}</Label></div>
      {!data || !sales || !t ? <Loading error={error} /> : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Bills today" value={t.bills} money={false} sub={`${t.items} ${t.items === 1 ? 'item' : 'items'}`} />
            <StatTile label="Total billed" value={t.sales} />
          </div>
          <Card className="mt-3 grid grid-cols-3 gap-2 p-3 text-center">
            {(['cash', 'upi', 'udhar'] as const).map((k) => <div key={k}><Label>{k === 'upi' ? 'UPI' : k[0].toUpperCase() + k.slice(1)}</Label><div className="num font-semibold">{rupees(t[k])}</div></div>)}
          </Card>
          <Section title="My bills today">
            {sales.length ? <Card>{sales.flatMap((s) => s.lines.map((l, i) => <SaleLineRow key={`${s.id}-${i}`} s={s} l={l} />))}</Card> : <Empty text="No bills yet today." />}
          </Section>
          <Section title="My expenses today" right={<Btn size="sm" variant="ghost" onClick={() => setAdding(true)}><Plus size={16} />Add expense</Btn>}>
            {data.expenses.length
              ? <Card>{data.expenses.map((e) => <Row key={e.id} title={e.label} sub={<span className="num">{time(e.ts)}</span>} right={<Money v={e.amount} className="font-semibold" />} />)}</Card>
              : <Empty text="No expenses added today." />}
          </Section>
        </>
      )}
      <Btn block className="mt-6" onClick={signOut}><LogOut size={18} />Log out</Btn>
      {adding && <ExpenseSheet onClose={() => setAdding(false)} />}
    </div>
  )
}
