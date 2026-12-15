import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import type { Worker } from '../../contracts'
import { api, useData } from '../../ports'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Empty, Field, Label, Loading, Money, Pill, Row, Section, Segmented, Sheet, StatTile, SubPage, cx } from '../../components/ui'
import { SaleLineRow } from '../../components/SaleLineRow'
import { addDays, dateShort, dayKey, fromKey, monthKey } from '../../lib/format'
import { belowMin, saleTotal, summarize } from '../../lib/logic'
import { EmailCodeField, codeReady } from './fields'

const MIN_PW = 10

export default function WorkersPage() {
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const m = fromKey(monthKey(new Date()))
  const { data, error } = useData(() => Promise.all([
    api.workers.list(),
    api.owner.period(m.toISOString(), new Date(m.getFullYear(), m.getMonth() + 1, 1).toISOString()),
  ]))
  if (!data) return <Loading error={error} />
  const [workers, month] = data
  const open = workers.find((w) => w.id === openId)
  if (open) return <SubPage title={open.name} onBack={() => setOpenId(null)}><WorkerProfile w={open} /></SubPage>
  return (
    <div>
      <Btn variant="primary" block onClick={() => setAdding(true)}><UserPlus size={18} />Add worker</Btn>
      <Card className="mt-3">
        {workers.map((w) => {
          const t = summarize(month.sales.filter((s) => s.workerId === w.id))
          return <Row key={w.id} onClick={() => setOpenId(w.id)} title={<span className={cx(!w.active && 'text-muted')}>{w.name}</span>} sub={`@${w.username} · this month ${t.bills} bills`}
            right={w.active ? <Money v={t.sales} short className="font-semibold" /> : <Pill tone="bad">Disabled</Pill>} />
        })}
        {!workers.length && <div className="p-4 text-muted">No workers yet.</div>}
      </Card>
      {adding && <AddWorkerSheet onClose={() => setAdding(false)} />}
    </div>
  )
}

function AddWorkerSheet({ onClose }: { onClose: () => void }) {
  const { toast } = useApp()
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const save = async () => {
    try {
      await api.workers.create(name.trim(), pw, code)
      toast(`Worker added · ${name.trim()}`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title="Add worker" footer={<Btn variant="primary" block disabled={!name.trim() || pw.length < MIN_PW || !codeReady(code)} onClick={save}>Save worker</Btn>}>
      <div className="space-y-4">
        <Field label="Name"><input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sunil" /></Field>
        <Field label="Password" hint={`at least ${MIN_PW}`}><input className="inp" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Tell it to the worker" autoComplete="new-password" /></Field>
        <EmailCodeField purpose="worker" value={code} onChange={setCode} />
        {err && <div className="text-[13px] text-bad">{err}</div>}
      </div>
    </Sheet>
  )
}

function WorkerProfile({ w }: { w: Worker }) {
  const { toast } = useApp()
  const [days, setDays] = useState('7')
  const [reset, setReset] = useState(false)
  const from = fromKey(dayKey(addDays(new Date(), 1 - Number(days))))
  const to = fromKey(dayKey(addDays(new Date(), 1)))
  const { data, error } = useData(() => api.owner.period(from.toISOString(), to.toISOString()), [days])
  const toggleActive = async () => {
    try {
      await api.workers.setActive(w.id, !w.active)
      toast(w.active ? `${w.name} disabled · logged out everywhere` : `${w.name} enabled`)
    } catch (e) { toast(errorText(e)) }
  }
  const sales = data?.sales.filter((s) => s.workerId === w.id).sort((a, b) => b.ts.localeCompare(a.ts)) ?? []
  const t = summarize(sales)
  const below = sales.flatMap((s) => s.lines).filter(belowMin).length
  const dayKeys = [...new Set(sales.map((s) => dayKey(s.ts)))]
  return (
    <div>
      <Label>@{w.username} · since {dateShort(w.since)} · {w.active ? 'active' : 'disabled'}</Label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Btn onClick={() => setReset(true)}>Reset password</Btn>
        <Btn variant={w.active ? 'danger' : 'primary'} onClick={toggleActive}>{w.active ? 'Disable' : 'Enable'}</Btn>
      </div>
      <div className="mt-4"><Segmented value={days} onChange={setDays} options={[{ value: '1', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} /></div>
      {!data ? <Loading error={error} /> : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <StatTile label="Sales" value={t.sales} sub={`${t.bills} bills`} />
            <StatTile label="Profit" value={t.profit} sub={below ? <span className="text-bad">{below} below minimum</span> : 'none below minimum'} />
          </div>
          {dayKeys.map((k) => {
            const ss = sales.filter((s) => dayKey(s.ts) === k)
            return (
              <Section key={k} title={dateShort(fromKey(k))} right={<Money v={ss.reduce((a, s) => a + saleTotal(s), 0)} className="text-[13px] font-semibold" />}>
                <Card>{ss.flatMap((s) => s.lines.map((l, i) => <SaleLineRow key={s.id + i} s={s} l={l} />))}</Card>
              </Section>
            )
          })}
          {!sales.length && <div className="mt-4"><Empty text="No sales in this period." /></div>}
        </>
      )}
      {reset && <ResetPasswordSheet w={w} onClose={() => setReset(false)} />}
    </div>
  )
}

function ResetPasswordSheet({ w, onClose }: { w: Worker; onClose: () => void }) {
  const { toast } = useApp()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const save = async () => {
    try {
      await api.workers.resetPassword(w.id, pw)
      toast(`Password reset · ${w.name} is logged out`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title={`New password for ${w.name}`} footer={<Btn variant="primary" block disabled={pw.length < MIN_PW} onClick={save}>Save password</Btn>}>
      <Field label="New password" hint={`at least ${MIN_PW}`} error={err}><input className="inp" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
      <p className="mt-2 text-[13px] text-muted">The worker is logged out on all phones and uses the new password next time.</p>
    </Sheet>
  )
}
