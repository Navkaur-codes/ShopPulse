import { useState } from 'react'
import { Contact, Copy, ListPlus, Send, UserPlus } from 'lucide-react'
import type { Category, OwnerCustomer } from '../../contracts'
import { api, useData } from '../../ports'
import { addDays, dayKey, dateShort } from '../../lib/format'
import { download } from '../../lib/csv'
import { matchesCustomer } from '../../lib/logic'
import { toVcf } from '../../lib/whatsapp'
import { NewCustomerSheet } from '../../components/customers'
import { useApp } from '../../components/state'
import { Btn, Card, Checkbox, Chip, ChipRow, Empty, Label, Loading, Money, Pill, SearchBox } from '../../components/ui'
import { AddToListSheet, CustomerSheet, OfferQueue } from './ownerSheets'

const FILTERS = [['all', 'All'], ['today', 'Today'], ['week', 'This week'], ['item', 'Bought item'], ['udhar', 'Udhar'], ['offers', 'Offers OK']] as const
type Filter = (typeof FILTERS)[number][0]
type SheetState = { kind: 'customer'; c: OwnerCustomer } | { kind: 'new' | 'list' | 'offer' } | null

export default function OwnerCustomersPage() {
  const customers = useData(() => api.customers.list())
  const cats = useData(() => api.catalog.categories())
  const lists = useData(() => api.lists.list())
  if (!customers.data || !cats.data || !lists.data) return <Loading error={customers.error ?? cats.error ?? lists.error} />
  return <CustomerList all={customers.data} cats={cats.data.filter((c) => !c.hidden)} listNames={lists.data.map((l) => `${l.name} (${l.memberIds.length})`)} />
}

function CustomerList({ all, cats, listNames }: { all: OwnerCustomer[]; cats: Category[]; listNames: string[] }) {
  const { toast } = useApp()
  const [filter, setFilter] = useState<Filter>('all')
  const [itemCat, setItemCat] = useState(cats[0]?.id ?? '')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [sheet, setSheet] = useState<SheetState>(null)

  const today = dayKey(new Date()), weekAgo = addDays(new Date(), -7).toISOString()
  const list = all.filter((c) => {
    if (!matchesCustomer(c, q)) return false
    if (filter === 'today') return c.lastVisit != null && dayKey(c.lastVisit) === today
    if (filter === 'week') return c.lastVisit != null && c.lastVisit >= weekAgo
    if (filter === 'item') return c.categoryIds.includes(itemCat)
    if (filter === 'udhar') return c.udhar > 0
    if (filter === 'offers') return c.offersOk
    return true
  }).sort((a, b) => (b.lastVisit ?? '').localeCompare(a.lastVisit ?? ''))

  const picked = list.filter((c) => sel.has(c.id))
  const toggle = (id: string) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setSel(n) }
  const exportVcf = () => {
    download(`customers-${picked.length}.vcf`, toVcf(picked), 'text/vcard')
    toast(`Exported ${picked.length} contacts`)
  }
  const copyNumbers = () => navigator.clipboard.writeText(picked.map((c) => `+91${c.phone}`).join('\n'))
    .then(() => toast(`Copied ${picked.length} numbers`), () => toast('The browser blocked copying'))

  return (
    <div>
      <div className="flex gap-2">
        <div className="flex-1"><SearchBox value={q} onChange={setQ} placeholder="Name or number" /></div>
        <Btn variant="primary" aria-label="Add customer" onClick={() => setSheet({ kind: 'new' })}><UserPlus size={18} /></Btn>
      </div>
      <div className="mt-2 space-y-2">
        <ChipRow>{FILTERS.map(([k, l]) => <Chip key={k} active={filter === k} onClick={() => { setFilter(k); setSel(new Set()) }}>{l}</Chip>)}</ChipRow>
        {filter === 'item' && <ChipRow>{cats.map((c) => <Chip key={c.id} active={itemCat === c.id} onClick={() => setItemCat(c.id)}>{c.name}</Chip>)}</ChipRow>}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <Checkbox label="Select all" checked={list.length > 0 && picked.length === list.length} onChange={(v) => setSel(new Set(v ? list.map((c) => c.id) : []))}>
          <span className="text-sm">Select all ({list.length})</span>
        </Checkbox>
        {picked.length > 0 && <span className="text-sm font-medium text-accent">{picked.length} selected</span>}
      </div>
      {picked.length > 0 && (
        <div className="mb-3 grid grid-cols-2 gap-2">
          <Btn variant="primary" onClick={() => setSheet({ kind: 'offer' })}><Send size={18} />Send offer</Btn>
          <Btn onClick={() => setSheet({ kind: 'list' })}><ListPlus size={18} />Add to list</Btn>
          <Btn onClick={exportVcf}><Contact size={18} />Export .vcf</Btn>
          <Btn onClick={copyNumbers}><Copy size={18} />Copy numbers</Btn>
        </div>
      )}

      {list.length ? (
        <Card>
          {list.map((c) => (
            <div key={c.id} className="flex items-center border-b border-line pl-1 last:border-0">
              <Checkbox label={`Select ${c.name}`} checked={sel.has(c.id)} onChange={() => toggle(c.id)} />
              <button onClick={() => setSheet({ kind: 'customer', c })} className="min-w-0 flex-1 py-3 pr-4 text-left">
                <div className="truncate font-medium">{c.name}</div>
                <Label><span className="num">+91 {c.phone}</span>{c.lastVisit && <> · <Money v={c.spent} short /> · last {dateShort(c.lastVisit)}</>}</Label>
                {(c.openPreorder || c.udhar > 0 || c.offersOk) && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {c.udhar > 0 && <Pill tone="bad">Udhar <Money v={c.udhar} /></Pill>}
                    {c.openPreorder && <Pill tone="accent">Pre-order</Pill>}
                    {c.offersOk && <Pill>Offers OK</Pill>}
                  </div>
                )}
              </button>
            </div>
          ))}
        </Card>
      ) : <Empty text="No customers match this filter." />}
      {listNames.length > 0 && <div className="mt-4"><Label>Lists: {listNames.join(' · ')}</Label></div>}

      {sheet?.kind === 'customer' && <CustomerSheet c={sheet.c} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'new' && <NewCustomerSheet onClose={() => setSheet(null)} onSaved={() => setSheet(null)} />}
      {sheet?.kind === 'list' && <AddToListSheet ids={picked.map((c) => c.id)} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'offer' && <OfferQueue people={picked} onClose={() => setSheet(null)} />}
    </div>
  )
}
