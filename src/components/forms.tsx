import { useMemo, useState } from 'react'
import { Minus, Plus, Search, Trash2 } from 'lucide-react'
import type { Category, Compat, Connector, LineItem, PaymentMode, PhoneModel, Product } from '../types'
import { CATEGORIES } from '../types'
import { addEntry, addPreOrder, restock, saveProduct, useDB } from '../lib/db'
import { addDays, dayKey, rupee, uid } from '../lib/format'
import { Field, Modal, Segmented, StockBadge } from './ui'
import { iconFor } from './icons'

export function ModelSelect({ value, onChange, models, placeholder = 'Select phone model' }: { value: string; onChange: (v: string) => void; models: PhoneModel[]; placeholder?: string }) {
  const brands = [...new Set(models.map((m) => m.brand))]
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {brands.map((b) => (
        <optgroup key={b} label={b}>
          {models.filter((m) => m.brand === b).map((m) => (
            <option key={m.id} value={m.id}>{m.brand} {m.name}</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

function PaymentPicker({ value, onChange }: { value: PaymentMode; onChange: (v: PaymentMode) => void }) {
  return <Segmented value={value} onChange={onChange} options={[{ value: 'upi', label: 'UPI' }, { value: 'cash', label: 'Cash' }]} />
}

const nowLocal = () => {
  const d = new Date()
  return `${dayKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// ---------------- New ledger entry ----------------
type EntryKind = 'sale' | 'repair' | 'expense'
const EXPENSES = ['Shop rent', 'Electricity bill', 'Helper salary', 'Tea & snacks', 'Market transport', 'Mobile recharge / internet', 'Other']

export function EntryForm({ open, onClose, initialKind = 'sale' }: { open: boolean; onClose: () => void; initialKind?: EntryKind }) {
  const db = useDB()
  const [kind, setKind] = useState<EntryKind>(initialKind)
  const [lines, setLines] = useState<LineItem[]>([])
  const [q, setQ] = useState('')
  const [payment, setPayment] = useState<PaymentMode>('upi')
  const [customer, setCustomer] = useState('')
  const [when, setWhen] = useState(nowLocal)
  // repair
  const [repairWhat, setRepairWhat] = useState('Screen replacement')
  const [repairModel, setRepairModel] = useState('')
  const [charge, setCharge] = useState('')
  const [partsCost, setPartsCost] = useState('')
  // expense
  const [expName, setExpName] = useState(EXPENSES[0])
  const [expAmt, setExpAmt] = useState('')
  const [note, setNote] = useState('')

  const reset = () => {
    setLines([]); setQ(''); setCustomer(''); setWhen(nowLocal()); setCharge(''); setPartsCost(''); setExpAmt(''); setNote(''); setRepairModel('')
  }

  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return []
    const words = s.split(/\s+/)
    return db.products
      .filter((p) => {
        const hay = (p.name + ' ' + p.category).toLowerCase()
        return words.every((w) => hay.includes(w))
      })
      .slice(0, 8)
  }, [q, db.products])

  const addLine = (p: Product) => {
    setLines((ls) => {
      const ex = ls.find((l) => l.productId === p.id)
      if (ex) return ls.map((l) => (l === ex ? { ...l, qty: l.qty + 1 } : l))
      return [...ls, { productId: p.id, name: p.name, category: p.category, qty: 1, price: p.price, cost: p.cost }]
    })
    setQ('')
  }

  const saleTotal = lines.reduce((s, l) => s + l.price * l.qty, 0)
  const saleProfit = lines.reduce((s, l) => s + (l.price - l.cost) * l.qty, 0)

  const canSave =
    (kind === 'sale' && lines.length > 0) ||
    (kind === 'repair' && Number(charge) > 0) ||
    (kind === 'expense' && Number(expAmt) > 0)

  const save = () => {
    const date = new Date(when).toISOString()
    if (kind === 'sale') addEntry({ type: 'sale', date, items: lines, payment, customer: customer || undefined, note: note || undefined })
    if (kind === 'repair') {
      const m = db.models.find((x) => x.id === repairModel)
      addEntry({
        type: 'repair', date, payment, customer: customer || undefined, note: note || undefined,
        items: [{ name: `${repairWhat}${m ? ` – ${m.brand} ${m.name}` : ''}`, category: 'Repair', qty: 1, price: Number(charge), cost: Number(partsCost) || 0 }],
      })
    }
    if (kind === 'expense')
      addEntry({ type: 'expense', date, payment, note: note || undefined, items: [{ name: expName, category: 'Expense', qty: 1, price: Number(expAmt), cost: 0 }] })
    reset()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New ledger entry"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={!canSave} onClick={save}>Save entry</button>
        </>
      }
    >
      <div className="space-y-4">
        <Segmented value={kind} onChange={setKind} options={[{ value: 'sale', label: '🛒 Sale' }, { value: 'repair', label: '🔧 Repair' }, { value: 'expense', label: '💸 Expense' }]} />

        {kind === 'sale' && (
          <>
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input className="input pl-10" placeholder="Search item… e.g. glass note 13" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
              {results.length > 0 && (
                <div className="mt-2 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-white/10 dark:bg-[#0c1024]">
                  {results.map((p) => {
                    const I = iconFor(p.category)
                    return (
                      <button key={p.id} onClick={() => addLine(p)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-white/5">
                        <I size={16} className="shrink-0 text-brand-500" />
                        <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        <span className="font-semibold">{rupee(p.price)}</span>
                        <StockBadge product={p} />
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            {lines.length === 0 ? (
              <p className="muted rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm dark:border-white/10">Search and tap items to add them to this bill.</p>
            ) : (
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{l.name}</p>
                      <button onClick={() => setLines(lines.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-500"><Trash2 size={16} /></button>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex items-center rounded-lg border border-slate-200 dark:border-white/10">
                        <button className="p-1.5" onClick={() => setLines(lines.map((x, j) => (j === i ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))}><Minus size={14} /></button>
                        <span className="w-7 text-center text-sm font-semibold">{l.qty}</span>
                        <button className="p-1.5" onClick={() => setLines(lines.map((x, j) => (j === i ? { ...x, qty: x.qty + 1 } : x)))}><Plus size={14} /></button>
                      </div>
                      <span className="muted text-xs">×</span>
                      <input
                        type="number"
                        className="input w-28 py-1.5"
                        value={l.price}
                        onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))}
                      />
                      <span className="muted ml-auto text-xs">cost {rupee(l.cost)}</span>
                    </div>
                  </div>
                ))}
                <div className="flex justify-between rounded-xl bg-brand-50 px-4 py-3 text-sm dark:bg-brand-500/10">
                  <span>Total <b className="text-base">{rupee(saleTotal)}</b></span>
                  <span className="text-emerald-600 dark:text-emerald-400">Profit <b>{rupee(saleProfit)}</b></span>
                </div>
              </div>
            )}
          </>
        )}

        {kind === 'repair' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Repair work" className="col-span-2">
              <select className="input" value={repairWhat} onChange={(e) => setRepairWhat(e.target.value)}>
                {['Screen replacement', 'Battery replacement', 'Charging port repair', 'Speaker / mic repair', 'Software flashing', 'Back glass replacement', 'Water damage cleaning', 'Other repair'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Phone model" className="col-span-2"><ModelSelect value={repairModel} onChange={setRepairModel} models={db.models} placeholder="Other / not listed" /></Field>
            <Field label="Charged to customer (₹)"><input type="number" className="input" value={charge} onChange={(e) => setCharge(e.target.value)} placeholder="1500" /></Field>
            <Field label="Parts cost (₹)"><input type="number" className="input" value={partsCost} onChange={(e) => setPartsCost(e.target.value)} placeholder="800" /></Field>
          </div>
        )}

        {kind === 'expense' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expense type"><select className="input" value={expName} onChange={(e) => setExpName(e.target.value)}>{EXPENSES.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Amount (₹)"><input type="number" className="input" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} placeholder="500" /></Field>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {kind !== 'expense' && <Field label="Customer (optional)"><input className="input" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Name" /></Field>}
          <Field label="Date & time" className={kind === 'expense' ? 'col-span-2' : ''}><input type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        </div>
        <Field label="Note (optional)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything to remember" /></Field>
        <div>
          <span className="label">Payment</span>
          <PaymentPicker value={payment} onChange={setPayment} />
        </div>
      </div>
    </Modal>
  )
}

// ---------------- New pre-order ----------------
export interface PreOrderPrefill { itemName?: string; category?: Category; modelId?: string; price?: number; cost?: number }

export function PreOrderForm({ open, onClose, prefill }: { open: boolean; onClose: () => void; prefill?: PreOrderPrefill }) {
  const db = useDB()
  const [customer, setCustomer] = useState('')
  const [phone, setPhone] = useState('')
  const [modelId, setModelId] = useState(prefill?.modelId ?? '')
  const [itemName, setItemName] = useState(prefill?.itemName ?? '')
  const [category, setCategory] = useState<Category>(prefill?.category ?? 'Cover')
  const [total, setTotal] = useState(prefill?.price ? String(prefill.price) : '')
  const [cost, setCost] = useState(prefill?.cost ? String(prefill.cost) : '')
  const [advance, setAdvance] = useState('100')
  const [due, setDue] = useState(dayKey(addDays(new Date(), 1)))
  const [payment, setPayment] = useState<PaymentMode>('upi')

  const ok = customer && itemName && Number(total) > 0 && Number(advance) >= 0 && Number(advance) <= Number(total)

  const save = () => {
    const m = db.models.find((x) => x.id === modelId)
    const name = m && !itemName.includes(m.name) ? `${itemName} – ${m.brand} ${m.name}` : itemName
    addPreOrder(
      { customer, phone, itemName: name, category, modelId: modelId || undefined, total: Number(total), cost: Number(cost) || 0, advance: Number(advance), expectedDate: new Date(due).toISOString() },
      payment,
    )
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New pre-order"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={!ok} onClick={save}>Take advance & save</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Customer name"><input className="input" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Gurpreet" autoFocus /></Field>
        <Field label="Mobile number"><input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98xxxxxxxx" /></Field>
        <Field label="Phone model" className="col-span-2"><ModelSelect value={modelId} onChange={setModelId} models={db.models} placeholder="Other / not listed" /></Field>
        <Field label="Item wanted" className="col-span-2"><input className="input" value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Transparent back cover" /></Field>
        <Field label="Category"><select className="input" value={category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Expected by"><input type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        <Field label="Total price (₹)"><input type="number" className="input" value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
        <Field label="Market cost (₹, est.)"><input type="number" className="input" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
        <Field label="Advance taken (₹)"><input type="number" className="input" value={advance} onChange={(e) => setAdvance(e.target.value)} /></Field>
        <div>
          <span className="label">Advance paid by</span>
          <PaymentPicker value={payment} onChange={setPayment} />
        </div>
        {Number(total) > 0 && (
          <p className="col-span-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            Balance to collect on delivery: <b>{rupee(Math.max(0, Number(total) - Number(advance)))}</b>
          </p>
        )}
      </div>
    </Modal>
  )
}

// ---------------- Add / edit product ----------------
export function ProductForm({ open, onClose, product }: { open: boolean; onClose: () => void; product?: Product }) {
  const db = useDB()
  const [p, setP] = useState<Product>(
    product ?? { id: uid('p'), name: '', category: 'Tempered Glass', compat: { kind: 'models', models: [] }, cost: 0, price: 0, qty: 0, lowAt: 3, location: '' },
  )
  const [modelQ, setModelQ] = useState('')
  const upd = (patch: Partial<Product>) => setP((x) => ({ ...x, ...patch }))
  const setCompat = (c: Compat) => upd({ compat: c })
  const selected = p.compat.kind === 'models' ? p.compat.models : []
  const toggleModel = (id: string) =>
    setCompat({ kind: 'models', models: selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] })

  const ok = p.name.trim() && p.price > 0 && (p.compat.kind !== 'models' || p.compat.models.length > 0)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? 'Edit item' : 'Add new item'}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={!ok} onClick={() => { saveProduct(p); onClose() }}>Save item</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Item name" className="col-span-2"><input className="input" value={p.name} onChange={(e) => upd({ name: e.target.value })} placeholder="9D Tempered Glass – Redmi Note 13" /></Field>
        <Field label="Category"><select className="input" value={p.category} onChange={(e) => upd({ category: e.target.value as Category })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Shelf / box location"><input className="input" value={p.location} onChange={(e) => upd({ location: e.target.value })} placeholder="Rack A / Box 2" /></Field>
        <Field label="Cost price (₹)"><input type="number" className="input" value={p.cost || ''} onChange={(e) => upd({ cost: Number(e.target.value) })} /></Field>
        <Field label="Selling price (₹)"><input type="number" className="input" value={p.price || ''} onChange={(e) => upd({ price: Number(e.target.value) })} /></Field>
        <Field label="Quantity in shop"><input type="number" className="input" value={p.qty} onChange={(e) => upd({ qty: Number(e.target.value) })} /></Field>
        <Field label="Warn when ≤"><input type="number" className="input" value={p.lowAt} onChange={(e) => upd({ lowAt: Number(e.target.value) })} /></Field>

        <div className="col-span-2">
          <span className="label">Fits which phones?</span>
          <Segmented
            value={p.compat.kind}
            onChange={(k) => setCompat(k === 'models' ? { kind: 'models', models: [] } : k === 'connector' ? { kind: 'connector', connector: 'Type-C' } : { kind: 'universal' })}
            options={[{ value: 'models', label: 'Specific models' }, { value: 'connector', label: 'By port' }, { value: 'universal', label: 'All phones' }]}
          />
        </div>
        {p.compat.kind === 'connector' && (
          <Field label="Port type" className="col-span-2">
            <select className="input" value={p.compat.connector} onChange={(e) => setCompat({ kind: 'connector', connector: e.target.value as Connector })}>
              {['Type-C', 'Lightning', 'Micro-USB'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        )}
        {p.compat.kind === 'models' && (
          <div className="col-span-2">
            <input className="input mb-2" placeholder="Filter models…" value={modelQ} onChange={(e) => setModelQ(e.target.value)} />
            <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto">
              {db.models
                .filter((m) => `${m.brand} ${m.name}`.toLowerCase().includes(modelQ.toLowerCase()))
                .map((m) => (
                  <button key={m.id} onClick={() => toggleModel(m.id)} className={selected.includes(m.id) ? 'chip-on' : 'chip-off'}>
                    {m.brand} {m.name}
                  </button>
                ))}
            </div>
          </div>
        )}
        {p.price > 0 && p.cost > 0 && (
          <p className="col-span-2 text-sm text-emerald-600 dark:text-emerald-400">
            Profit per piece: <b>{rupee(p.price - p.cost)}</b> ({Math.round(((p.price - p.cost) / p.price) * 100)}% margin)
          </p>
        )}
      </div>
    </Modal>
  )
}

// ---------------- Restock ----------------
export function RestockForm({ open, onClose, product }: { open: boolean; onClose: () => void; product: Product }) {
  const [qty, setQty] = useState('10')
  const [cost, setCost] = useState(String(product.cost))
  const [payment, setPayment] = useState<PaymentMode>('cash')
  const total = Number(qty) * Number(cost)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Restock from market"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={!(Number(qty) > 0)} onClick={() => { restock(product.id, Number(qty), Number(cost), payment); onClose() }}>Add to stock</button>
        </>
      }
    >
      <p className="mb-4 font-semibold">{product.name}</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pieces bought"><input type="number" className="input" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus /></Field>
        <Field label="Cost per piece (₹)"><input type="number" className="input" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
        <div className="col-span-2"><span className="label">Paid by</span><PaymentPicker value={payment} onChange={setPayment} /></div>
      </div>
      <p className="mt-4 rounded-xl bg-slate-100 px-4 py-3 text-sm dark:bg-white/5">
        New stock: <b>{product.qty + (Number(qty) || 0)}</b> pcs · Purchase recorded in ledger: <b>{rupee(total || 0)}</b>
      </p>
    </Modal>
  )
}

