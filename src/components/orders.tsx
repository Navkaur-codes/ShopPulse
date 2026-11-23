// Shared order sheets: Stock screens (A, D) and the Orders tab (C) all use them.
import { useState } from 'react'
import { MessageCircle, Plus } from 'lucide-react'
import type { Customer, Item } from '../contracts'
import { api, useData } from '../ports'
import { dateShort, rupees } from '../lib/format'
import { fillTemplate, waLink } from '../lib/whatsapp'
import { CustomerPicker } from './customers'
import { errorText, useApp } from './state'
import { ItemPickerSheet } from './stock'
import { Btn, Card, Empty, Field, LinkBtn, Loading, MoneyInput, NumInput, Pill, Row, Sheet } from './ui'

export function AddReorderSheet({ onClose, item }: { onClose: () => void; item?: Item }) {
  const { toast } = useApp()
  const [qty, setQty] = useState('5')
  const [text, setText] = useState('')
  const [picked, setPicked] = useState(item)
  const [picking, setPicking] = useState(false)
  const [err, setErr] = useState('')
  const name = picked?.name ?? text.trim()
  const save = async () => {
    try {
      await api.reorders.add({ itemId: picked?.id ?? null, text: name, qty: Number(qty) })
      toast(`Added to reorder · ${name}`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  if (picking) return <ItemPickerSheet allowOut title="Pick item to reorder" onClose={() => setPicking(false)} onPick={(it) => setPicked(it)} />
  return (
    <Sheet onClose={onClose} title="Add to reorder list" footer={<Btn variant="primary" block onClick={save} disabled={!name || !Number(qty)}>Add to list</Btn>}>
      <div className="space-y-4">
        {picked ? (
          <Card><Row title={picked.name} sub={`${picked.location} · now ${picked.qty}`} right={<Btn size="sm" variant="ghost" onClick={() => setPicked(undefined)}>Change</Btn>} /></Card>
        ) : (
          <>
            <Btn block onClick={() => setPicking(true)}>Pick from stock</Btn>
            <Field label="…or type what to order"><input className="inp" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Pixel 8a armor cover" /></Field>
          </>
        )}
        <Field label="Qty needed" error={err}><NumInput value={qty} onChange={setQty} /></Field>
      </div>
    </Sheet>
  )
}

/** Worker: add + send to the supplier. The owner also gets Done (via `onDone`, adds to stock) and Delete. */
export function ReorderList({ onDone }: { onDone?: (id: string) => void }) {
  const { toast } = useApp()
  const [adding, setAdding] = useState(false)
  const list = useData(() => api.reorders.list())
  const items = useData(() => api.catalog.items())
  const settings = useData(() => api.catalog.settings())
  const templates = useData(() => api.catalog.templates())
  if (!list.data || !items.data || !settings.data || !templates.data) return <Loading error={list.error ?? items.error ?? settings.error ?? templates.error} />

  const body = templates.data.find((t) => t.key === 'reorder')?.body ?? '{items}'
  const listText = fillTemplate(body, { shop: settings.data.shopName, items: list.data.map((r, i) => `${i + 1}. ${r.text} × ${r.qty}`).join('\n') })
  const remove = async (id: string) => {
    try {
      await api.reorders.remove(id)
      toast('Removed from reorder list', () => { api.reorders.restore(id).catch((e) => toast(errorText(e))) })
    } catch (e) { toast(errorText(e)) }
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={() => setAdding(true)}><Plus size={18} />Add item</Btn>
        <LinkBtn variant="primary" href={list.data.length ? waLink(settings.data.supplierPhone, listText) : null}><MessageCircle size={18} />Send on WhatsApp</LinkBtn>
      </div>
      <div className="mt-3">
        {list.data.length ? (
          <Card>
            {list.data.map((r) => {
              const it = items.data!.find((i) => i.id === r.itemId)
              return (
                <Row key={r.id} title={r.text} sub={<>Qty {r.qty} · {r.by} · {dateShort(r.ts)}{it && <> · now {it.qty}</>}</>} right={!onDone && <Pill tone="warn">Pending</Pill>}>
                  {onDone && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Btn size="sm" variant="primary" onClick={() => onDone(r.id)}>Done · add to stock</Btn>
                      <Btn size="sm" variant="danger" onClick={() => remove(r.id)}>Delete</Btn>
                    </div>
                  )}
                </Row>
              )
            })}
          </Card>
        ) : <Empty text="Reorder list is empty." />}
      </div>
      {!onDone && <p className="mt-3 text-[13px] text-muted">Only the owner marks items as received and adds them to stock.</p>}
      {adding && <AddReorderSheet onClose={() => setAdding(false)} />}
    </div>
  )
}

export function NewPreorderSheet({ onClose, item }: { onClose: () => void; item?: Item }) {
  const { toast } = useApp()
  const [cust, setCust] = useState<Customer | null>(null)
  const [what, setWhat] = useState(item?.name ?? '')
  const [model, setModel] = useState(item?.fits[0] ?? '')
  const [total, setTotal] = useState(item ? String(item.price) : '')
  const [adv, setAdv] = useState('')
  const [tried, setTried] = useState(false)
  const [err, setErr] = useState('')
  const save = async () => {
    setTried(true)
    if (!cust || !what.trim() || !Number(total)) return
    try {
      await api.preorders.create({ customerId: cust.id, item: what.trim(), model: model.trim(), total: Number(total), advance: Number(adv) })
      toast(`Pre-order saved · advance ${rupees(Number(adv))}`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title="New pre-order" footer={<Btn variant="primary" block onClick={save}>Save pre-order</Btn>}>
      <div className="space-y-4">
        <Field label="Customer (required)" error={tried && !cust && 'Pick or add a customer'}><CustomerPicker value={cust} onChange={setCust} required /></Field>
        <Field label="Item" error={tried && !what.trim() && 'What does the customer want?'}><input className="inp" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="e.g. Folder – Original" /></Field>
        <Field label="Phone model"><input className="inp" value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. Samsung A55" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Total price" error={tried && !Number(total) && 'Enter price'}><MoneyInput value={total} onChange={setTotal} /></Field>
          <Field label="Advance taken" error={err}><MoneyInput value={adv} onChange={setAdv} placeholder="0" /></Field>
        </div>
      </div>
    </Sheet>
  )
}
