import { useState } from 'react'
import { MessageCircle, Phone, Plus, X } from 'lucide-react'
import type { Pay, Preorder } from '../../contracts'
import { api, useData } from '../../ports'
import { dateShort, rupees } from '../../lib/format'
import { telLink } from '../../lib/whatsapp'
import { NewPreorderSheet } from '../../components/orders'
import { PriceEditSheet, lastEdit } from '../../components/sheets'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Empty, Field, IconBtn, Label, LinkBtn, Loading, Money, MoneyInput, Pill, Segmented, Sheet, cx } from '../../components/ui'
import { MessageSheet, amountText, firstName } from '../customers/MessageSheet'

const STAGES: { id: Preorder['status']; label: string }[] = [{ id: 'advance', label: 'Advance' }, { id: 'bought', label: 'Bought' }, { id: 'delivered', label: 'Delivered' }]

function PreorderCard({ p }: { p: Preorder }) {
  const { toast } = useApp()
  const [sheet, setSheet] = useState<'bought' | 'tell' | 'deliver' | 'bargain' | null>(null)
  const idx = STAGES.findIndex((s) => s.id === p.status)
  const bal = p.total - p.advance
  // Soft delete; a delivered pre-order's sale stays in the reports.
  const remove = async () => {
    try {
      await api.preorders.remove(p.id)
      toast(`Pre-order deleted · ${p.item}`, () => { api.preorders.restore(p.id).catch((e) => toast(errorText(e))) })
    } catch (e) { toast(errorText(e)) }
  }
  const bargain = async (total: number, reason: string) => {
    await api.preorders.editPrice(p.id, total, reason)
    toast(`Price changed ${rupees(p.total)} → ${rupees(total)}`)
    setSheet(null)
  }
  const markBought = async (cost: number) => {
    await api.preorders.markBought(p.id, cost)
    toast('Marked bought · tell the customer', () => { api.preorders.undoBought(p.id).catch((e) => toast(errorText(e))) })
    setSheet(null)
  }
  const deliver = async (final: number, pay: Pay) => {
    await api.preorders.deliver(p.id, final, pay)
    toast(`Delivered · collected ${rupees(final - p.advance)}`, () => { api.preorders.undoDeliver(p.id).catch((e) => toast(errorText(e))) })
    setSheet(null)
  }
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{p.item}</div>
          <Label>{p.model} · {p.customerName} · due {dateShort(p.due)}</Label>
          {p.edits.length > 0 && <Label>Price {lastEdit(p.edits)}</Label>}
        </div>
        <Pill tone={p.status === 'delivered' ? 'ok' : p.status === 'bought' ? 'accent' : 'warn'}>{STAGES[idx].label}</Pill>
        <div className="-mr-3 -mt-3"><IconBtn label={`Delete pre-order ${p.item}`} onClick={remove}><X size={18} /></IconBtn></div>
      </div>
      <div className="mt-3 flex gap-1">{STAGES.map((s, i) => <span key={s.id} className={cx('h-1.5 flex-1 rounded-full', i <= idx ? 'bg-accent' : 'bg-line')} />)}</div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div><Label>Total</Label><Money v={p.total} className="font-semibold" /></div>
        <div><Label>Advance</Label><Money v={p.advance} className="font-semibold" /></div>
        <div><Label>Balance</Label><Money v={bal} className={cx('font-semibold', bal > 0 && 'text-warn')} /></div>
      </div>
      {p.status !== 'delivered' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {p.status === 'bought' && (
            <>
              <Btn variant="soft" onClick={() => setSheet('tell')}><MessageCircle size={18} />Tell customer</Btn>
              <LinkBtn href={telLink(p.customerPhone)}><Phone size={18} />Call</LinkBtn>
            </>
          )}
          <Btn onClick={() => setSheet('bargain')}>Bargain</Btn>
          {p.status === 'advance' && <Btn variant="primary" onClick={() => setSheet('bought')}>Mark bought</Btn>}
          {p.status === 'bought' && <Btn variant="primary" onClick={() => setSheet('deliver')}>Delivered · {rupees(bal)}</Btn>}
        </div>
      )}
      {sheet === 'bought' && <BoughtSheet onClose={() => setSheet(null)} onSave={markBought} />}
      {sheet === 'tell' && <MessageSheet title="Tell customer" onClose={() => setSheet(null)} customerId={p.customerId} phone={p.customerPhone} template="order_ready"
        values={{ name: firstName(p.customerName), item: `${p.item} (${p.model})`, balance: amountText(bal) }} />}
      {sheet === 'bargain' && <PriceEditSheet title="Bargain pre-order price" current={p.total} lowest={p.advance} onClose={() => setSheet(null)} onSave={bargain} />}
      {sheet === 'deliver' && <DeliverSheet p={p} onClose={() => setSheet(null)} onSave={deliver} />}
    </Card>
  )
}

/** Runs `save`, showing a server refusal under the field instead of closing. */
function useSave() {
  const [err, setErr] = useState('')
  const run = async (save: () => Promise<void>) => { try { await save() } catch (e) { setErr(errorText(e)) } }
  return { err, clear: () => setErr(''), run }
}

function BoughtSheet({ onClose, onSave }: { onClose: () => void; onSave: (cost: number) => Promise<void> }) {
  const [cost, setCost] = useState('')
  const s = useSave()
  return (
    <Sheet onClose={onClose} title="Mark bought" footer={<Btn variant="primary" block disabled={cost === ''} onClick={() => s.run(() => onSave(Number(cost)))}>Save · bought</Btn>}>
      <Field label="Cost price (what the shop paid)" error={s.err}><MoneyInput value={cost} onChange={(v) => { setCost(v); s.clear() }} autoFocus /></Field>
      <p className="mt-2 text-[13px] text-muted">Used to work out the profit when the pre-order is delivered.</p>
    </Sheet>
  )
}

// The customer can still bargain at the counter: the final price may be lowered, but not below the advance.
function DeliverSheet({ p, onClose, onSave }: { p: Preorder; onClose: () => void; onSave: (final: number, pay: Pay) => Promise<void> }) {
  const [final, setFinal] = useState(String(p.total))
  const [pay, setPay] = useState<Pay>('cash')
  const s = useSave()
  const n = Number(final)
  const error = n > p.total ? `More than the price ${rupees(p.total)}` : n < p.advance ? `Can't be less than the advance ${rupees(p.advance)}` : ''
  return (
    <Sheet onClose={onClose} title="Deliver and collect balance"
      footer={<Btn variant="primary" block disabled={!!error || final === ''} onClick={() => s.run(() => onSave(n, pay))}>Delivered · collect {rupees(Math.max(0, n - p.advance))}</Btn>}>
      <div className="space-y-4">
        <Field label="Final price" hint={n < p.total ? `bargain −${rupees(p.total - n)}` : undefined} error={error || s.err}><MoneyInput value={final} onChange={(v) => { setFinal(v); s.clear() }} /></Field>
        <div className="grid grid-cols-2 gap-2 text-center">
          <Card className="p-3"><Label>Advance paid</Label><Money v={p.advance} className="font-semibold" /></Card>
          <Card className="p-3"><Label>Collect now</Label><Money v={Math.max(0, n - p.advance)} className="text-xl font-semibold" /></Card>
        </div>
        <Field label="Payment"><Segmented value={pay} onChange={setPay} options={[{ value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }, { value: 'udhar', label: 'Udhar' }]} /></Field>
      </div>
    </Sheet>
  )
}

export function PreorderList() {
  const [adding, setAdding] = useState(false)
  const { data, error } = useData(() => api.preorders.list())
  if (!data) return <Loading error={error} />
  const open = data.filter((p) => p.status !== 'delivered')
  const done = data.filter((p) => p.status === 'delivered')
  return (
    <div>
      <Btn block variant="primary" onClick={() => setAdding(true)}><Plus size={18} />New pre-order</Btn>
      <div className="mt-3 space-y-3">{open.map((p) => <PreorderCard key={p.id} p={p} />)}</div>
      {!open.length && <div className="mt-3"><Empty text="No open pre-orders." /></div>}
      {done.length > 0 && (
        <details className="mt-6">
          <summary className="flex min-h-12 cursor-pointer items-center text-[13px] font-semibold uppercase tracking-wide text-muted">Delivered ({done.length})</summary>
          <div className="space-y-3">{done.map((p) => <PreorderCard key={p.id} p={p} />)}</div>
        </details>
      )}
      {adding && <NewPreorderSheet onClose={() => setAdding(false)} />}
    </div>
  )
}
