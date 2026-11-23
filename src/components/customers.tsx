import { useState } from 'react'
import { Search, UserPlus } from 'lucide-react'
import type { Customer } from '../contracts'
import { api, useData } from '../ports'
import { rupees } from '../lib/format'
import { phoneProblem } from '../lib/logic'
import { errorText, useApp } from './state'
import { Btn, Card, Checkbox, Field, Label, Pill, Row, SearchBox, Sheet } from './ui'

/** Search existing / + new / walk-in. `value` null = walk-in. */
export function CustomerPicker({ value, onChange, required }: { value: Customer | null; onChange: (c: Customer | null) => void; required?: boolean }) {
  const [mode, setMode] = useState<'search' | 'new' | null>(null)
  return (
    <div>
      {value ? (
        <Card className="flex items-center gap-3 py-1 pl-4 pr-1">
          <div className="min-w-0 flex-1">
            <div className="font-medium">{value.name}</div>
            <Label><span className="num">+91 {value.phone}</span>{value.udhar > 0 && <span className="text-bad"> · udhar {rupees(value.udhar)}</span>}</Label>
          </div>
          <Btn variant="ghost" onClick={() => onChange(null)}>Change</Btn>
        </Card>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <Btn onClick={() => setMode('search')}><Search size={18} />Search</Btn>
          <Btn onClick={() => setMode('new')}><UserPlus size={18} />New</Btn>
          <Btn variant={required ? 'secondary' : 'soft'} disabled={required}>Walk-in</Btn>
        </div>
      )}
      {mode === 'search' && <CustomerSearchSheet onClose={() => setMode(null)} onPick={(c) => { onChange(c); setMode(null) }} onNew={() => setMode('new')} />}
      {mode === 'new' && <NewCustomerSheet onClose={() => setMode(null)} onSaved={(c) => { onChange(c); setMode(null) }} />}
    </div>
  )
}

function CustomerSearchSheet({ onClose, onPick, onNew }: { onClose: () => void; onPick: (c: Customer) => void; onNew: () => void }) {
  const [q, setQ] = useState('')
  const { data, error } = useData(() => api.customers.search(q), [q])
  return (
    <Sheet onClose={onClose} title="Find customer" footer={<Btn block onClick={onNew}><UserPlus size={18} />New customer</Btn>}>
      <div className="sticky top-0 z-10 bg-card pb-2"><SearchBox value={q} onChange={setQ} placeholder="Name or last digits of number" autoFocus /></div>
      <Card>
        {data?.map((c) => <Row key={c.id} title={c.name} sub={<span className="num">+91 {c.phone}</span>} right={c.udhar > 0 && <Pill tone="bad">Udhar {rupees(c.udhar)}</Pill>} onClick={() => onPick(c)} />)}
        {data && !data.length && <div className="p-4 text-muted">No one found.</div>}
        {error && <div className="p-4 text-bad">{error}</div>}
      </Card>
    </Sheet>
  )
}

/** Saves the customer and hands it back. */
export function NewCustomerSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (c: Customer) => void }) {
  const { toast } = useApp()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [offersOk, setOffersOk] = useState(false)
  const [tried, setTried] = useState(false)
  const [err, setErr] = useState('')
  const save = async () => {
    setTried(true)
    if (!name.trim() || phoneProblem(phone)) return
    try {
      const c = await api.customers.create({ name: name.trim(), phone, offersOk })
      toast(`Customer added · ${c.name}`)
      onSaved(c)
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title="New customer" footer={<Btn variant="primary" block onClick={save}>Save customer</Btn>}>
      <div className="space-y-4">
        <Field label="Name" error={tried && !name.trim() && 'Enter a name'}><input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rahul Sharma" autoFocus /></Field>
        <Field label="Mobile number" error={(tried && phoneProblem(phone)) || err}>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">+91</span>
            <input className="inp num pl-12" inputMode="numeric" value={phone} onChange={(e) => { setPhone(e.target.value.replace(/\D/g, '').slice(0, 10)); setErr('') }} placeholder="98765 43210" />
          </div>
        </Field>
        <Checkbox checked={offersOk} onChange={setOffersOk} label="OK to send offers on WhatsApp">OK to send offers on WhatsApp</Checkbox>
      </div>
    </Sheet>
  )
}
