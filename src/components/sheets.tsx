// Small shared sheets: expenses (owner and worker) and lowering an amount with a reason (udhar, pre-order bargain).
import { useState } from 'react'
import type { PriceEdit } from '../contracts'
import { api } from '../ports'
import { rupees } from '../lib/format'
import { errorText, useApp } from './state'
import { Btn, Chip, ChipRow, Field, MoneyInput, Segmented, Sheet } from './ui'

const COMMON = ['Tea & snacks', 'Courier', 'Auto fare', 'Packing bags', 'Shop rent', 'Electricity bill']

/** Saved with who added it (the server takes that from the login). */
export function ExpenseSheet({ onClose }: { onClose: () => void }) {
  const { toast } = useApp()
  const [label, setLabel] = useState('')
  const [amt, setAmt] = useState('')
  const [err, setErr] = useState('')
  const save = async () => {
    try {
      await api.expenses.add(label.trim(), Number(amt))
      toast(`Expense saved · ${rupees(Number(amt))}`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title="Add expense" footer={<Btn variant="primary" block disabled={!label.trim() || !Number(amt)} onClick={save}>Save expense</Btn>}>
      <div className="space-y-4">
        <Field label="What for"><input className="inp" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Tea, courier" /></Field>
        <ChipRow>{COMMON.map((x) => <Chip key={x} active={label === x} onClick={() => setLabel(x)}>{x}</Chip>)}</ChipRow>
        <Field label="Amount" error={err}><MoneyInput value={amt} onChange={setAmt} /></Field>
      </div>
    </Sheet>
  )
}

const REASONS = ['Bargain', 'Mistake', 'Other'] as const

/** Lower an amount with a reason. `lowest` is the smallest allowed new amount. `onSave` may throw a server refusal. */
export function PriceEditSheet({ title, current, lowest = 0, onClose, onSave }: { title: string; current: number; lowest?: number; onClose: () => void; onSave: (n: number, reason: string) => Promise<void> }) {
  const [amt, setAmt] = useState('')
  const [reason, setReason] = useState<(typeof REASONS)[number]>('Bargain')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const n = Number(amt)
  const error = amt === '' ? '' : n >= current ? 'Must be less than the current amount' : n < lowest ? `Can't be less than ${rupees(lowest)} (already paid)` : ''
  const ok = amt !== '' && !error && (reason !== 'Other' || note.trim())
  const save = async () => {
    try { await onSave(n, reason === 'Other' ? `Other: ${note.trim()}` : reason) } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title={title} footer={<Btn variant="primary" block disabled={!ok} onClick={save}>Save new amount</Btn>}>
      <div className="space-y-4">
        <div className="py-2 text-center text-2xl font-semibold num">
          <span className="text-muted line-through">{rupees(current)}</span> <span className="text-muted">→</span> {amt ? rupees(n) : '₹ ?'}
        </div>
        <Field label="New amount" error={error || err}><MoneyInput value={amt} onChange={(v) => { setAmt(v); setErr('') }} autoFocus /></Field>
        <Field label="Reason"><Segmented value={reason} onChange={setReason} options={REASONS.map((r) => ({ value: r, label: r }))} /></Field>
        {reason === 'Other' && <Field label="Write the reason"><input className="inp" value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
        <p className="text-[13px] text-muted">Saved with your name and the time. The owner sees it in the activity log.</p>
      </div>
    </Sheet>
  )
}

/** "₹5,000 → ₹4,900 · Bargain" for the most recent edit. */
export const lastEdit = (edits: PriceEdit[]) => edits[0] && `${rupees(edits[0].old)} → ${rupees(edits[0].new)} · ${edits[0].reason}`
