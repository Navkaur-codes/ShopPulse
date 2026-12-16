import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { RepairCode } from '../../contracts'
import { api, useData } from '../../ports'
import { codeTaken, repairsByCode } from '../../lib/logic'
import { cleanCode } from '../../lib/format'
import { CostReveal } from '../../components/CostReveal'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Empty, Field, Label, Loading, MoneyInput, Row, SearchBox, Sheet } from '../../components/ui'

const thisMonth = () => {
  const now = new Date()
  return [new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()] as const
}

// Only the owner sets repair codes and their cost. Workers bill them by code on the Bill screen.
export default function RepairPage() {
  const repairs = useData(() => api.catalog.repairs())
  // Counts only; this is the owner's own verified sales data, the same Analytics uses.
  const month = useData(() => api.owner.period(...thisMonth()).then((p) => new Map(repairsByCode(p.sales).map((r) => [r.code, r.count]))))
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<RepairCode | 'new' | null>(null)
  if (!repairs.data || !month.data) return <Loading error={repairs.error ?? month.error} />

  const s = q.trim().toLowerCase()
  const list = repairs.data.filter((r) => !s || `${r.code} ${r.name}`.toLowerCase().includes(s))
  return (
    <div>
      <div className="flex gap-2">
        <div className="flex-1"><SearchBox value={q} onChange={setQ} placeholder="Code or repair" /></div>
        <Btn variant="primary" onClick={() => setEditing('new')}><Plus size={18} />Add code</Btn>
      </div>
      <div className="mb-2 mt-3"><Label>{list.length} repair codes · sales and profit per code are in Analytics</Label></div>
      {list.length ? (
        <Card>
          {list.map((r) => {
            const n = month.data!.get(r.code) ?? 0
            return (
            <Row key={r.code} title={<><b className="num">{r.code}</b> · {r.name}</>} sub={`Done ${n} ${n === 1 ? 'time' : 'times'} this month`} onClick={() => setEditing(r)}>
              <div onClick={(e) => e.stopPropagation()}><CostReveal name={`${r.code} · ${r.name}`} target={{ kind: 'repair', code: r.code }} /></div>
            </Row>
            )
          })}
        </Card>
      ) : <Empty text={repairs.data.length ? 'No repair code matches.' : 'No repair codes yet. Add the first one.'} />}
      {editing && <RepairCodeSheet code={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function RepairCodeSheet({ code, onClose }: { code?: RepairCode; onClose: () => void }) {
  const { toast } = useApp()
  const items = useData(() => api.catalog.items())
  const repairs = useData(() => api.catalog.repairs())
  const [c, setC] = useState(code?.code ?? '')
  const [name, setName] = useState(code?.name ?? '')
  // The old cost is never loaded into the page (only ⓘ + PIN shows it); a blank cost on an edit keeps it.
  const [cost, setCost] = useState('')
  const [err, setErr] = useState('')
  const taken = !!items.data && !!repairs.data && codeTaken(items.data, repairs.data, c, code?.code)
  const ok = c.length >= 2 && !taken && name.trim() && (code || cost !== '')

  const save = async () => {
    try {
      await api.repairs.save({ code: c, name: name.trim(), cost: cost === '' ? null : Number(cost) }, code?.code)
      toast(`Repair code ${code ? 'saved' : 'added'} · ${c}`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  const remove = async () => {
    const gone = code!.code
    try {
      await api.repairs.remove(gone)
      toast(`Deleted ${gone}`, () => { api.repairs.restore(gone).catch((e) => toast(errorText(e))) })
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title={code ? `Edit ${code.code}` : 'New repair code'}
      footer={<div className="grid grid-cols-2 gap-2">{code ? <Btn variant="danger" onClick={remove}>Delete</Btn> : <Btn onClick={onClose}>Cancel</Btn>}<Btn variant="primary" disabled={!ok} onClick={save}>Save</Btn></div>}>
      <div className="space-y-4">
        <Field label="Code" hint="letter + number, e.g. F5" error={taken && `${c} is already used`}>
          <input className="inp num uppercase tracking-widest" value={c} maxLength={4} autoFocus={!code} onChange={(e) => setC(cleanCode(e.target.value))} />
        </Field>
        <Field label="Repair"><input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Folder change · A35 (copy)" /></Field>
        <Field label="Cost price" hint="owner only" error={err}><MoneyInput value={cost} onChange={setCost} placeholder={code ? 'Leave blank to keep the old cost' : undefined} /></Field>
        <p className="text-[13px] text-muted">Workers see the code and name only. They type the repair charge when they bill it.</p>
      </div>
    </Sheet>
  )
}
