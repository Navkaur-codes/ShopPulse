import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import type { Customer, OwnerCustomer, Template, TemplateKey } from '../../contracts'
import { api, useData } from '../../ports'
import { dateShort, dayKey } from '../../lib/format'
import { fillTemplate, telLink, waLink } from '../../lib/whatsapp'
import { SaleLineRow } from '../../components/SaleLineRow'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Chip, ChipRow, Empty, Field, Label, LinkBtn, Loading, Pill, Row, Sheet } from '../../components/ui'
import { firstName } from './MessageSheet'
import { UdharCard } from './udhar'

export function CustomerSheet({ c, onClose }: { c: OwnerCustomer; onClose: () => void }) {
  const sales = useData(() => api.customers.history(c.id), [c.id])
  const udhar = useData(() => api.udhar.list())
  const pre = useData(() => api.preorders.list())
  const ready = sales.data && udhar.data && pre.data
  const days = sales.data ? [...new Set(sales.data.map((s) => dayKey(s.ts)))].slice(0, 15) : []
  return (
    <Sheet onClose={onClose} title={c.name}>
      <div className="space-y-4">
        <Label><span className="num">+91 {c.phone}</span> · {c.offersOk ? 'offers OK' : 'no offers'}</Label>
        <div className="grid grid-cols-2 gap-2">
          <LinkBtn href={telLink(c.phone)}>Call</LinkBtn>
          <LinkBtn variant="soft" href={waLink(c.phone, `Hi ${firstName(c.name)}, `)}><MessageCircle size={18} />WhatsApp</LinkBtn>
        </div>
        {!ready ? <Loading error={sales.error ?? udhar.error ?? pre.error} /> : (
          <>
            {udhar.data!.filter((u) => u.customerId === c.id).map((u) => <UdharCard key={u.id} u={u} />)}
            {pre.data!.some((p) => p.customerId === c.id) && (
              <Card>
                {pre.data!.filter((p) => p.customerId === c.id).map((p) => (
                  <Row key={p.id} title={`Pre-order · ${p.item}`} sub={`${p.model} · ${dateShort(p.createdAt)}`} right={<Pill tone={p.status === 'delivered' ? 'ok' : 'accent'}>{p.status}</Pill>} />
                ))}
              </Card>
            )}
            <div>
              <h4 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-muted">Bought, by day</h4>
              {days.length ? days.map((k) => (
                <div key={k} className="mb-3">
                  <div className="mb-1"><Label>{dateShort(k)}</Label></div>
                  <Card>{sales.data!.filter((s) => dayKey(s.ts) === k).flatMap((s) => s.lines.map((l, i) => <SaleLineRow key={s.id + i} s={s} l={l} />))}</Card>
                </div>
              )) : <Empty text="No purchases yet." />}
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}

export function AddToListSheet({ onClose, ids }: { onClose: () => void; ids: string[] }) {
  const { toast } = useApp()
  const lists = useData(() => api.lists.list())
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const addTo = async (target: { listId: string } | { newName: string }, label: string) => {
    try {
      await api.lists.addTo(target, ids)
      toast(`${ids.length} added to ${label}`)
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title={`Add ${ids.length} to a list`}>
      <div className="space-y-4">
        {lists.data ? lists.data.length > 0 && (
          <Card>{lists.data.map((l) => <Row key={l.id} title={l.name} sub={`${l.memberIds.length} people`} onClick={() => addTo({ listId: l.id }, l.name)} />)}</Card>
        ) : <Loading error={lists.error} />}
        <Field label="Or a new list" error={err}>
          <div className="flex gap-2">
            <input className="inp flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Diwali offers" />
            <Btn variant="primary" disabled={!name.trim()} onClick={() => addTo({ newName: name.trim() }, name.trim())}>Create</Btn>
          </div>
        </Field>
      </div>
    </Sheet>
  )
}

/** One customer per screen: Open WhatsApp, send there, come back, Next. Skips anyone without "offers OK". Never sends by itself. */
export function OfferQueue({ onClose, people }: { onClose: () => void; people: Customer[] }) {
  const templates = useData(() => api.catalog.templates())
  const settings = useData(() => api.catalog.settings())
  if (!templates.data || !settings.data) return <Sheet onClose={onClose} title="Send offer"><Loading error={templates.error ?? settings.error} /></Sheet>
  return <Queue onClose={onClose} people={people} templates={templates.data.filter((t) => t.key !== 'reorder')} shop={settings.data.shopName} />
}

function Queue({ onClose, people, templates, shop }: { onClose: () => void; people: Customer[]; templates: Template[]; shop: string }) {
  const { toast } = useApp()
  const [tpl, setTpl] = useState<TemplateKey>('offer')
  const [i, setI] = useState(-1)
  const ok = people.filter((p) => p.offersOk)
  const body = templates.find((t) => t.key === tpl)?.body ?? ''
  const cur = ok[i]
  const text = cur ? fillTemplate(body, { name: firstName(cur.name), shop }) : ''
  const next = () => { if (i + 1 < ok.length) setI(i + 1); else { toast(`Offer queue done · ${ok.length} opened`); onClose() } }
  return (
    <Sheet onClose={onClose} title={cur ? `${i + 1} of ${ok.length}` : 'Send offer'} onBack={i > 0 ? () => setI(i - 1) : undefined}>
      {cur ? (
        <div className="space-y-4">
          <div className="h-1.5 rounded-full bg-page"><div className="h-1.5 rounded-full bg-accent" style={{ width: `${((i + 1) / ok.length) * 100}%` }} /></div>
          <div><div className="text-xl font-semibold">{cur.name}</div><Label><span className="num">+91 {cur.phone}</span></Label></div>
          <Card className="whitespace-pre-wrap p-3 text-sm">{text}</Card>
          <LinkBtn variant="primary" block href={waLink(cur.phone, text)} onClick={() => { api.messages.log(cur.id, tpl).catch(() => undefined) }}>
            <MessageCircle size={18} />Open WhatsApp
          </LinkBtn>
          <Btn block onClick={next}>{i + 1 < ok.length ? 'Next' : 'Finish'}</Btn>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Template"><ChipRow>{templates.map((t) => <Chip key={t.key} active={tpl === t.key} onClick={() => setTpl(t.key)}>{t.name}</Chip>)}</ChipRow></Field>
          <Card className="whitespace-pre-wrap p-3 text-sm">{body}</Card>
          <div className="text-sm">{ok.length} will get it{people.length > ok.length && <span className="text-muted"> · {people.length - ok.length} skipped (no “offers OK”)</span>}</div>
          <Btn variant="primary" block disabled={!ok.length} onClick={() => setI(0)}>Start · one customer per screen</Btn>
        </div>
      )}
    </Sheet>
  )
}
