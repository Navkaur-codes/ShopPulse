import { useState } from 'react'
import type { RepairCode } from '../../contracts'
import { Btn, Card, Field, MoneyInput, Row, SearchBox, Sheet } from '../../components/ui'

// Repair jobs by code and name. The worker never sees their cost.
export function RepairPickerSheet({ repairs, onClose, onPick }: { repairs: RepairCode[]; onClose: () => void; onPick: (rc: RepairCode) => void }) {
  const [q, setQ] = useState('')
  const s = q.trim().toLowerCase()
  const list = repairs.filter((r) => !s || `${r.code} ${r.name}`.toLowerCase().includes(s))
  return (
    <Sheet onClose={onClose} title="Pick repair">
      <div className="sticky top-0 z-10 bg-card pb-2"><SearchBox value={q} onChange={setQ} placeholder="Code or repair, e.g. folder" autoFocus /></div>
      <Card>
        {list.map((r) => <Row key={r.code} title={<><b className="num">{r.code}</b> · {r.name}</>} onClick={() => { onPick(r); onClose() }} />)}
        {!list.length && <div className="p-4 text-muted">No repair code found. Ask the owner to add it.</div>}
      </Card>
    </Sheet>
  )
}

export interface SpotItem { name: string; cost: number; price: number }

// Something not in stock and not a repair, bought and sold on the spot.
export function SpotSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (s: SpotItem) => void }) {
  const [name, setName] = useState('')
  const [cost, setCost] = useState('')
  const [price, setPrice] = useState('')
  const ok = name.trim() && Number(price) > 0
  return (
    <Sheet onClose={onClose} title="On-spot item" footer={<Btn variant="primary" block disabled={!ok} onClick={() => { onAdd({ name: name.trim(), cost: Number(cost), price: Number(price) }); onClose() }}>Add to bill</Btn>}>
      <div className="space-y-4">
        <p className="text-[13px] text-muted">For an item that isn't in stock or in the repair list, bought and sold right away.</p>
        <Field label="Item name"><input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pixel 8a cover" autoFocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cost price (CP)"><MoneyInput value={cost} onChange={setCost} /></Field>
          <Field label="Selling price (SP)"><MoneyInput value={price} onChange={setPrice} /></Field>
        </div>
      </div>
    </Sheet>
  )
}
