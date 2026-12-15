import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { CodeInput } from '../../contracts'
import { api, useData } from '../../ports'
import { codeTaken } from '../../lib/logic'
import { cleanCode } from '../../lib/format'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Chip, ChipRow, Field, Loading, MoneyInput, NumInput, Segmented, Sheet, cx } from '../../components/ui'

interface CodeRow { code: string; label: string; price: string; cost: string; min: string; qty: string }
const blankCode = (code: string): CodeRow => ({ code, label: '', price: '', cost: '', min: '', qty: '' })

// The category is remembered for the next item (this visit only), so entering 20 cables in a row is quick.
let lastCat = ''

export function AddItemSheet({ onClose, initialName = '' }: { onClose: () => void; initialName?: string }) {
  const cats = useData(() => api.catalog.categories())
  const models = useData(() => api.catalog.phoneModels())
  const items = useData(() => api.catalog.items())
  const repairs = useData(() => api.catalog.repairs())
  const settings = useData(() => api.catalog.settings())
  const ready = cats.data && models.data && items.data && repairs.data && settings.data
  if (!ready) {
    return <Sheet onClose={onClose} title="Add item"><Loading error={cats.error ?? models.error ?? items.error ?? repairs.error ?? settings.error} /></Sheet>
  }
  const visible = cats.data!.filter((c) => !c.hidden)
  return (
    <AddItemForm onClose={onClose} initialName={initialName} cats={visible} models={models.data!} defaultLowAt={settings.data!.defaultLowAt}
      taken={(code) => codeTaken(items.data!, repairs.data!, code)} />
  )
}

function AddItemForm({ onClose, initialName, cats, models, defaultLowAt, taken }: {
  onClose: () => void; initialName: string; cats: { id: string; name: string }[]; models: string[]; defaultLowAt: number; taken: (code: string) => boolean
}) {
  const { toast } = useApp()
  const [cat, setCat] = useState(cats.some((c) => c.id === lastCat) ? lastCat : cats[0]?.id ?? '')
  const [name, setName] = useState(initialName)
  const [fits, setFits] = useState<string[]>([])
  const [loc, setLoc] = useState('')
  const [qty, setQty] = useState('')
  const [low, setLow] = useState(String(defaultLowAt))
  const [price, setPrice] = useState('')
  const [mode, setMode] = useState<'simple' | 'codes'>('simple')
  const [cost, setCost] = useState('')
  const [min, setMin] = useState('')
  const [codes, setCodes] = useState<CodeRow[]>([blankCode('')])
  const [tried, setTried] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  // Stock and repair codes share one code box on the Bill screen, so they must not clash (the server checks again).
  const codeProblem = (c: CodeRow, i: number) =>
    c.code.length < 2 ? 'Code needs 2–4 letters or digits'
    : taken(c.code) ? `${c.code} is already used`
    : codes.some((x, k) => k < i && x.code === c.code) ? `${c.code} is twice in this item`
    : !Number(c.cost) ? 'Enter the cost'
    : ''
  const codesInvalid = codes.some((c, i) => codeProblem(c, i))
  const setCodeField = (i: number, patch: Partial<CodeRow>) => setCodes(codes.map((c, k) => (k === i ? { ...c, ...patch } : c)))
  const nextCode = () => { const p = codes[0]?.code[0] ?? 'Q'; return p + ([...'ABCDEFGH'].find((ch) => !codes.some((c) => c.code === p + ch)) ?? '') }

  const save = async () => {
    setTried(true)
    setErr('')
    if (!cat || !name.trim() || !Number(price) || (mode === 'simple' ? !Number(cost) : codesInvalid)) return
    const codeInputs: CodeInput[] = mode === 'codes'
      ? codes.map((c) => ({ code: c.code, label: c.label.trim(), price: Number(c.price || price), cost: Number(c.cost), min: Number(c.min || c.cost), qty: c.qty ? Number(c.qty) : null }))
      : []
    setBusy(true)
    try {
      const it = await api.stock.addItem({
        name: name.trim(), categoryId: cat, fits, location: loc.trim(), lowAt: Number(low), price: Number(price),
        simple: mode === 'simple' ? { qty: Number(qty), cost: Number(cost), min: Number(min || cost) } : null,
        codes: codeInputs,
      })
      lastCat = cat
      toast(`Item added · ${it.name}`)
      onClose()
    } catch (e) { setErr(errorText(e)) } finally { setBusy(false) }
  }

  return (
    <Sheet onClose={onClose} title="Add item" wide footer={<Btn variant="primary" block onClick={save} disabled={busy}>Save item</Btn>}>
      <div className="space-y-4">
        <Field label="Category" error={tried && !cat && 'Add a category first (More → Categories)'}>
          <ChipRow>{cats.map((k) => <Chip key={k.id} active={cat === k.id} onClick={() => setCat(k.id)}>{k.name}</Chip>)}</ChipRow>
        </Field>
        <Field label="Item name" error={tried && !name.trim() && 'Enter a name'}>
          <input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Type-C to Type-C 1m (60W)" />
        </Field>
        <Field label="Fits which phones" hint={fits.length ? `${fits.length} picked` : 'none picked = all'}>
          <ChipRow>{models.map((m) => <Chip key={m} active={fits.includes(m)} onClick={() => setFits(fits.includes(m) ? fits.filter((x) => x !== m) : [...fits, m])}>{m}</Chip>)}</ChipRow>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Location"><input className="inp" value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Rack G4" /></Field>
          <Field label="Suggested price" error={tried && !Number(price) && 'Enter price'}><MoneyInput value={price} onChange={setPrice} /></Field>
          {mode === 'simple' && <Field label="Qty"><NumInput value={qty} onChange={setQty} placeholder="0" /></Field>}
          <Field label="Low-stock alert at"><NumInput value={low} onChange={setLow} /></Field>
        </div>
        <Field label="Price setup">
          <Segmented value={mode} onChange={setMode} options={[{ value: 'simple', label: 'Simple' }, { value: 'codes', label: 'With codes' }]} />
        </Field>
        {mode === 'simple' ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cost price" error={tried && !Number(cost) && 'Enter cost'}><MoneyInput value={cost} onChange={setCost} /></Field>
            <Field label="Minimum price"><MoneyInput value={min} onChange={setMin} placeholder={cost} /></Field>
          </div>
        ) : (
          <div className="space-y-3">
            {codes.map((c, i) => {
              const problem = (tried || (c.code.length >= 2 && taken(c.code))) && codeProblem(c, i)
              return (
                <Card key={i} className="p-3">
                  <div className="grid grid-cols-[80px_1fr_44px] items-end gap-2">
                    <Field label="Code"><input className={cx('inp num uppercase', problem && 'border-bad')} value={c.code} maxLength={4} placeholder="QA" onChange={(e) => setCodeField(i, { code: cleanCode(e.target.value) })} /></Field>
                    <Field label="Quality label"><input className="inp" value={c.label} onChange={(e) => setCodeField(i, { label: e.target.value })} placeholder="Folder – Quality A" /></Field>
                    <button type="button" aria-label="Remove code" disabled={codes.length === 1} onClick={() => setCodes(codes.filter((_, k) => k !== i))} className="flex h-12 w-11 items-center justify-center text-muted disabled:opacity-30"><Trash2 size={18} /></button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Field label="Price"><MoneyInput value={c.price} onChange={(v) => setCodeField(i, { price: v })} placeholder={price} /></Field>
                    <Field label="Qty (opt.)"><NumInput value={c.qty} onChange={(v) => setCodeField(i, { qty: v })} /></Field>
                    <Field label="Cost"><MoneyInput value={c.cost} onChange={(v) => setCodeField(i, { cost: v })} /></Field>
                    <Field label="Min"><MoneyInput value={c.min} onChange={(v) => setCodeField(i, { min: v })} placeholder={c.cost} /></Field>
                  </div>
                  {problem && <div className="mt-1 text-[13px] text-bad">{problem}</div>}
                </Card>
              )
            })}
            <Btn block variant="ghost" onClick={() => setCodes([...codes, blankCode(nextCode())])}><Plus size={18} />Add code</Btn>
          </div>
        )}
        <p className="text-[13px] text-muted">Costs and minimum prices are private to you. Workers only see the name, codes, qty and location.</p>
        {err && <div className="text-[13px] text-bad">{err}</div>}
      </div>
    </Sheet>
  )
}
