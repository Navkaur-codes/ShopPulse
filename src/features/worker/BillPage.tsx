import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { BillLineInput, Customer, Item, Pay, PriceCode, RepairCode } from '../../contracts'
import { api, useData } from '../../ports'
import { available, billTotal, findCode } from '../../lib/logic'
import { cleanCode, rupees } from '../../lib/format'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Field, Label, Loading, MoneyInput, Segmented, Stepper } from '../../components/ui'
import { CustomerPicker } from '../../components/customers'
import { ItemPickerSheet } from '../../components/stock'
import { RepairPickerSheet, SpotSheet, type SpotItem } from './BillSheets'

// A bill line on the phone. Only the on-spot CP the worker typed is a cost; the server looks up every other cost.
type NewLine = { name: string; detail: string; price: string } & (
  | { kind: 'stock'; itemId: string; code: string | null }
  | { kind: 'repair'; code: string }
  | { kind: 'spot'; cost: number }
)
type Line = NewLine & { key: number; qty: number }

const toInput = (l: Line): BillLineInput => {
  const price = Number(l.price)
  if (l.kind === 'stock') return { kind: 'stock', itemId: l.itemId, code: l.code, qty: l.qty, price }
  if (l.kind === 'repair') return { kind: 'repair', code: l.code, qty: l.qty, price }
  return { kind: 'spot', name: l.name, cost: l.cost, qty: l.qty, price }
}
// Stock and repair lines with the same item or code merge into one line; on-spot lines never do.
const sameLine = (a: NewLine, b: Line) =>
  (a.kind === 'stock' && b.kind === 'stock' && a.itemId === b.itemId && a.code === b.code) ||
  (a.kind === 'repair' && b.kind === 'repair' && a.code === b.code)

export default function BillPage() {
  const items = useData(() => api.catalog.items())
  const repairs = useData(() => api.catalog.repairs())
  if (!items.data || !repairs.data) return <Loading error={items.error ?? repairs.error} />
  return <Bill items={items.data} repairs={repairs.data} />
}

function Bill({ items, repairs }: { items: Item[]; repairs: RepairCode[] }) {
  const { toast } = useApp()
  const [lines, setLines] = useState<Line[]>([])
  const [code, setCode] = useState('')
  const [sheet, setSheet] = useState<'stock' | 'repair' | 'spot' | null>(null)
  const [cust, setCust] = useState<Customer | null>(null)
  const [pay, setPay] = useState<Pay>('cash')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const hit = code.length >= 2 ? findCode(items, repairs, code) : undefined
  const left = (itemId: string, c: string | null) => { const it = items.find((x) => x.id === itemId); return it ? available(it, c) : 0 }
  const maxQty = (l: Line) => (l.kind === 'stock' ? left(l.itemId, l.code) : 99)
  const total = billTotal(lines.map((l) => ({ qty: l.qty, price: Number(l.price) })))

  const add = (line: NewLine) => {
    const same = lines.find((l) => sameLine(line, l))
    if (same) setLines(lines.map((l) => (l === same ? { ...l, qty: l.qty + 1 } : l)))
    else setLines([...lines, { ...line, key: Date.now(), qty: 1 }])
    setErr(''); setCode('')
  }
  const addStock = (item: Item, pc: PriceCode | null) => {
    if (available(item, pc?.code ?? null) <= 0) return setErr(`${pc?.code ?? item.name} is out of stock`)
    add({ kind: 'stock', itemId: item.id, code: pc?.code ?? null, name: item.name, detail: pc ? pc.label : item.location, price: String(pc ? pc.price : item.price) })
  }
  const addRepair = (rc: RepairCode) => add({ kind: 'repair', code: rc.code, name: rc.name, detail: 'Repair', price: '' })
  const addSpot = (s: SpotItem) => add({ kind: 'spot', cost: s.cost, name: s.name, detail: `On-spot · CP ${rupees(s.cost)}`, price: String(s.price) })
  const addByCode = () => {
    if (hit?.kind === 'stock') addStock(hit.item, hit.code)
    if (hit?.kind === 'repair') addRepair(hit.repair)
  }
  const updateLine = (key: number, patch: Partial<Pick<Line, 'qty' | 'price'>>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  const undo = (saleId: string) => api.bills.void(saleId).then(() => toast('Bill undone'), (e) => toast(errorText(e)))
  const save = async () => {
    if (!lines.length) return setErr('Add at least one item or repair')
    if (lines.some((l) => !Number(l.price))) return setErr('Enter the price for every line')
    const short = lines.find((l) => l.qty > maxQty(l))
    if (short) return setErr(`Only ${maxQty(short)} of ${short.name} left`)
    if (pay === 'udhar' && !cust) return setErr('Pick a customer for udhar')
    setBusy(true)
    try {
      const r = await api.bills.record({ lines: lines.map(toInput), customerId: cust?.id ?? null, pay })
      toast(`Bill saved · ${rupees(r.total)}${r.left != null ? ` · ${r.left} left` : ''}`, () => undo(r.saleId))
      setLines([]); setCust(null); setPay('cash'); setErr('')
    } catch (e) { setErr(errorText(e)) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <Field label="Type a code" hint="stock OA · repair F1">
          <div className="flex gap-2">
            <input className="inp num flex-1 uppercase tracking-widest" value={code} placeholder="OA" maxLength={4} autoCapitalize="characters"
              onChange={(e) => { setCode(cleanCode(e.target.value)); setErr('') }} onKeyDown={(e) => e.key === 'Enter' && addByCode()} />
            <Btn variant="primary" disabled={!hit} onClick={addByCode}>Add</Btn>
          </div>
        </Field>
        <div className="mt-2 min-h-6 text-sm">
          {hit?.kind === 'stock' && <span><b className="num">{hit.code.code}</b> → {hit.code.label} · {hit.item.name} · {available(hit.item, hit.code.code)} left</span>}
          {hit?.kind === 'repair' && <span><b className="num">{hit.repair.code}</b> → {hit.repair.name} · repair</span>}
          {!hit && <span className="text-muted">{code.length >= 2 ? `No stock or repair code ${code}` : 'Or add from the list:'}</span>}
        </div>
        <div className="mt-1 grid grid-cols-3 gap-2">
          <Btn onClick={() => setSheet('stock')}>Stock</Btn>
          <Btn onClick={() => setSheet('repair')}>Repair</Btn>
          <Btn onClick={() => setSheet('spot')}>On-spot</Btn>
        </div>
      </Card>

      {lines.map((l) => (
        <Card key={l.key} className="p-4">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{l.name}</div>
              <Label>{l.kind !== 'spot' && l.code && <><b className="num">{l.code}</b> · </>}{l.kind === 'stock' ? `${l.detail} · ${maxQty(l)} in stock` : l.detail}</Label>
            </div>
            <button type="button" aria-label="Remove line" onClick={() => setLines(lines.filter((y) => y.key !== l.key))} className="flex h-12 w-12 items-center justify-center rounded-xl text-muted active:bg-page"><Trash2 size={18} /></button>
          </div>
          <div className="mt-3 flex items-end gap-3">
            <Field label="Qty"><Stepper value={l.qty} max={maxQty(l)} onChange={(qty) => updateLine(l.key, { qty })} /></Field>
            <div className="flex-1"><Field label={l.kind === 'repair' ? 'Repair charge (each)' : 'Price sold at (each)'}><MoneyInput value={l.price} onChange={(price) => updateLine(l.key, { price })} autoFocus={l.kind === 'repair' && !l.price} /></Field></div>
          </div>
        </Card>
      ))}

      <Field label={pay === 'udhar' ? 'Customer (required for udhar)' : 'Customer'}><CustomerPicker value={cust} onChange={(c) => { setCust(c); setErr('') }} required={pay === 'udhar'} /></Field>
      <Field label="Payment">
        <Segmented value={pay} onChange={(v) => { setPay(v); setErr('') }} options={[{ value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }, { value: 'udhar', label: 'Udhar' }]} />
      </Field>

      {/* Sits just above the 60px bottom tab bar on phones. */}
      <div className="sticky bottom-[61px] z-20 -mx-4 border-t border-line bg-card px-4 py-3 md:bottom-0 md:mx-0 md:rounded-card md:border">
        {err && <div role="alert" className="mb-2 text-sm text-bad">{err}</div>}
        <div className="flex items-center gap-3">
          <div>
            <Label>Total · {lines.length} {lines.length === 1 ? 'line' : 'lines'}{pay === 'udhar' && ' · udhar'}</Label>
            <div className="num text-[28px] font-semibold leading-none">{rupees(total)}</div>
          </div>
          <Btn variant="primary" className="ml-auto flex-1" disabled={busy} onClick={save}>Save bill</Btn>
        </div>
      </div>

      {sheet === 'stock' && <ItemPickerSheet onClose={() => setSheet(null)} onPick={addStock} />}
      {sheet === 'repair' && <RepairPickerSheet repairs={repairs} onClose={() => setSheet(null)} onPick={addRepair} />}
      {sheet === 'spot' && <SpotSheet onClose={() => setSheet(null)} onAdd={addSpot} />}
    </div>
  )
}
