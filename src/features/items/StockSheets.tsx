import { useState } from 'react'
import type { Category, Item, Reorder } from '../../contracts'
import { api } from '../../ports'
import { rupees } from '../../lib/format'
import { CostReveal } from '../../components/CostReveal'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Chip, ChipRow, Field, MoneyInput, NumInput, Pill, QtyPill, Row, Sheet } from '../../components/ui'

export function ItemSheet({ item, cats, onClose, onAction }: { item: Item; cats: Category[]; onClose: () => void; onAction: (kind: 'restock' | 'reorder') => void }) {
  const { toast } = useApp()
  const [low, setLow] = useState(String(item.lowAt))
  const catName = cats.find((c) => c.id === item.categoryId)?.name ?? ''
  const saveLow = async (wholeCategory: boolean) => {
    const n = Number(low)
    try {
      await api.stock.setLowAt(wholeCategory ? { categoryId: item.categoryId } : { itemId: item.id }, n)
      toast(wholeCategory ? `Low alert set to ${n} for all ${catName}` : `Low alert set to ${n}`)
    } catch (e) { toast(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title={item.name}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2"><QtyPill item={item} /><Pill>{catName}</Pill><Pill>{item.location}</Pill></div>
        <Card>
          <Row title="Fits" sub={item.fits.join(', ')} />
          <Row title="Suggested price" right={<span className="num font-semibold">{rupees(item.price)}</span>} />
          {item.codes.map((c) => (
            <Row key={c.code} title={<><b className="num">{c.code}</b> · {c.label}</>} sub={<span className="num">{rupees(c.price)}</span>}
              right={c.qty != null && <span className="num text-muted">{c.qty} left</span>} />
          ))}
        </Card>
        <CostReveal name={item.name} target={{ kind: 'item', id: item.id }} />
        <Field label="Show “Low” when qty is at or below">
          <div className="flex flex-wrap gap-2">
            <div className="w-24"><NumInput value={low} onChange={setLow} /></div>
            <Btn onClick={() => saveLow(false)} disabled={low === ''}>Save</Btn>
            <Btn variant="ghost" onClick={() => saveLow(true)} disabled={low === ''}>Apply to {catName}</Btn>
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Btn variant="primary" onClick={() => onAction('restock')}>Restock</Btn>
          <Btn onClick={() => onAction('reorder')}>Add to reorder</Btn>
        </div>
      </div>
    </Sheet>
  )
}

export function RestockSheet({ item, onClose }: { item: Item; onClose: () => void }) {
  const { toast } = useApp()
  const [qty, setQty] = useState('10')
  const [cost, setCost] = useState('')
  const [code, setCode] = useState(item.codes[0]?.code ?? null)
  const [err, setErr] = useState('')
  const save = async () => {
    const n = Number(qty)
    try {
      const { purchaseId } = await api.stock.restock(item.id, code, n, cost ? Number(cost) : null)
      toast(`Restocked · ${item.name} now ${item.qty + n}`, () => { api.stock.undoRestock(purchaseId).catch((e) => toast(errorText(e))) })
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title={`Restock · ${item.name}`} footer={<Btn variant="primary" block onClick={save} disabled={!Number(qty)}>Add to stock</Btn>}>
      <div className="space-y-4">
        <div className="text-muted">In stock now: <b className="num text-ink">{item.qty}</b> · {item.location}</div>
        {item.codes.length > 0 && (
          <Field label="Quality"><ChipRow>{item.codes.map((c) => <Chip key={c.code} active={code === c.code} onClick={() => setCode(c.code)}>{c.code} · {c.label}</Chip>)}</ChipRow></Field>
        )}
        <Field label="Qty bought"><NumInput value={qty} onChange={setQty} /></Field>
        <Field label="Purchase cost per piece" hint="owner only" error={err}><MoneyInput value={cost} onChange={setCost} placeholder="Leave blank to keep the old cost" /></Field>
      </div>
    </Sheet>
  )
}

/** Reorder → Done. A reorder typed by hand has no item yet, so it is added as a new item instead. */
export function DoneSheet({ reorder, item, onClose, onNewItem }: { reorder: Reorder; item?: Item; onClose: () => void; onNewItem: (name: string) => void }) {
  const { toast } = useApp()
  const [qty, setQty] = useState(String(reorder.qty))
  const [cost, setCost] = useState('')
  const [err, setErr] = useState('')
  const save = async () => {
    const n = Number(qty)
    try {
      await api.reorders.done(reorder.id, n, cost ? Number(cost) : null)
      toast(`${item!.name} +${n} · stock now ${item!.qty + n}`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title="Received · add to stock"
      footer={item
        ? <Btn variant="primary" block onClick={save} disabled={!Number(qty)}>Add to stock and remove from list</Btn>
        : <Btn variant="primary" block onClick={() => onNewItem(reorder.text)}>Add as a new item</Btn>}>
      <div className="space-y-4">
        <Card><Row title={reorder.text} sub={<>Asked {reorder.qty} · by {reorder.by}{item && <> · now {item.qty} in stock</>}</>} /></Card>
        {item ? (
          <>
            <Field label="Qty bought"><NumInput value={qty} onChange={setQty} /></Field>
            <Field label="Cost per piece" hint="owner only" error={err}><MoneyInput value={cost} onChange={setCost} placeholder="Optional" /></Field>
          </>
        ) : <p className="text-muted">This was typed in by hand and is not in stock yet. Add it as a new item.</p>}
      </div>
    </Sheet>
  )
}
