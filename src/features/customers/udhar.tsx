import { useState } from 'react'
import type { PayNow, Udhar } from '../../contracts'
import { api, useData } from '../../ports'
import { dateShort, rupees, time } from '../../lib/format'
import { udharBalance } from '../../lib/logic'
import { PriceEditSheet, lastEdit } from '../../components/sheets'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Chip, Empty, Field, Label, Loading, Money, MoneyInput, Pill, Row, Segmented, Sheet } from '../../components/ui'
import { MessageSheet, amountText, firstName } from './MessageSheet'

type UdharSheet = 'pay' | 'edit' | 'remind' | 'history'

export function UdharCard({ u }: { u: Udhar }) {
  const { toast } = useApp()
  const bal = udharBalance(u)
  const paid = u.amount - bal
  const [sheet, setSheet] = useState<UdharSheet | null>(null)
  const takePayment = async (amt: number, method: PayNow) => {
    const { paymentId } = await api.udhar.pay(u.id, amt, method)
    setSheet(null)
    toast(amt >= bal ? `${u.customerName} cleared · udhar closed` : `Got ${rupees(amt)} · ${rupees(bal - amt)} left`,
      () => { api.udhar.undoPayment(paymentId).catch((e) => toast(errorText(e))) })
  }
  const editAmount = async (next: number, reason: string) => {
    await api.udhar.editAmount(u.id, next, reason)
    setSheet(null)
    toast(`Udhar changed ${rupees(bal)} → ${rupees(next)}`)
  }
  return (
    <Card className="p-4">
      <button className="flex w-full items-start gap-3 text-left" onClick={() => setSheet('history')}>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{u.customerName}</div>
          <Label>{u.note} · since {dateShort(u.createdAt)} · {u.by}</Label>
          {u.edits.length > 0 && <Label>Edited {lastEdit(u.edits)}</Label>}
        </div>
        <div className="text-right">
          <div className="text-xl font-semibold text-bad"><Money v={bal} /></div>
          {paid > 0 && <div className="text-xs text-muted">paid <Money v={paid} /></div>}
        </div>
      </button>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Btn size="sm" variant="primary" onClick={() => setSheet('pay')}>Take payment</Btn>
        <Btn size="sm" variant="soft" onClick={() => setSheet('remind')}>Remind</Btn>
        <Btn size="sm" onClick={() => setSheet('edit')}>Edit amount</Btn>
      </div>
      {sheet === 'pay' && <PaySheet bal={bal} onClose={() => setSheet(null)} onSave={takePayment} />}
      {sheet === 'edit' && <PriceEditSheet title="Edit udhar amount" current={bal} onClose={() => setSheet(null)} onSave={editAmount} />}
      {sheet === 'remind' && <MessageSheet title="Udhar reminder" onClose={() => setSheet(null)} customerId={u.customerId} phone={u.customerPhone} template="udhar_reminder"
        values={{ name: firstName(u.customerName), balance: amountText(bal) }} />}
      {sheet === 'history' && (
        <Sheet onClose={() => setSheet(null)} title={`Udhar · ${u.customerName}`}>
          <div className="py-2 text-center"><Label>Balance</Label><div className="text-[34px] font-semibold text-bad"><Money v={bal} /></div></div>
          <Card>
            <Row title={`Udhar given · ${u.note}`} sub={`${dateShort(u.createdAt)} · ${u.by}`} right={<Money v={u.original} className="font-semibold" />} />
            {[...u.edits].reverse().map((e, i) => (
              <Row key={i} title={<span className="num">{rupees(e.old)} → {rupees(e.new)}</span>} sub={`${e.reason} · ${e.by} · ${dateShort(e.ts)} ${time(e.ts)}`} right={<Pill tone="warn">−{rupees(e.old - e.new)}</Pill>} />
            ))}
            {u.payments.map((p) => (
              <Row key={p.id} title="Payment received" sub={`${dateShort(p.ts)} ${time(p.ts)} · ${p.method.toUpperCase()} · ${p.by}`} right={<Money v={p.amount} className="font-semibold text-ok" />} />
            ))}
          </Card>
          <p className="mt-3 text-[13px] text-muted">An edit counts as a discount. The entry leaves the list at ₹0 and stays in history.</p>
        </Sheet>
      )}
    </Card>
  )
}

function PaySheet({ onClose, bal, onSave }: { onClose: () => void; bal: number; onSave: (amt: number, method: PayNow) => Promise<void> }) {
  const [amt, setAmt] = useState('')
  const [method, setMethod] = useState<PayNow>('cash')
  const [err, setErr] = useState('')
  const n = Number(amt)
  const save = async () => {
    try { await onSave(n, method) } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title="Take payment" footer={<Btn variant="primary" block disabled={!n || n > bal} onClick={save}>Save payment</Btn>}>
      <div className="space-y-4">
        <div className="text-center text-muted">Balance <b className="num text-ink">{rupees(bal)}</b></div>
        <Field label="Amount received" error={(n > bal && 'More than the balance') || err}><MoneyInput value={amt} onChange={(v) => { setAmt(v); setErr('') }} autoFocus /></Field>
        <Chip onClick={() => setAmt(String(bal))}>Full {rupees(bal)}</Chip>
        <Segmented value={method} onChange={setMethod} options={[{ value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }]} />
      </div>
    </Sheet>
  )
}

/** Open udhar only: the server drops an entry from the list once it reaches ₹0. */
export function UdharList() {
  const { data, error } = useData(() => api.udhar.list())
  if (!data) return <Loading error={error} />
  const total = data.reduce((a, u) => a + udharBalance(u), 0)
  const people = new Set(data.map((u) => u.customerId)).size
  return (
    <div>
      <Card className="mb-3 p-4">
        <Label>Total udhar · {people} people</Label>
        <div className="text-[28px] font-semibold text-bad"><Money v={total} /></div>
      </Card>
      <div className="space-y-3">{data.map((u) => <UdharCard key={u.id} u={u} />)}</div>
      {!data.length && <Empty text="No udhar. Everyone has paid." />}
    </div>
  )
}
