import { useMemo, useState } from 'react'
import { CalendarClock, Check, ClipboardList, ClipboardPlus, HandCoins, MessageCircle, Phone, ShoppingBag, Truck, XCircle } from 'lucide-react'
import type { PaymentMode, PreOrder } from '../types'
import { setPreOrderStatus, useDB } from '../lib/db'
import { dayKey, fmtDate, rupee } from '../lib/format'
import { Badge, CatTile, Empty, Modal, PageHeader, Segmented, StatCard } from '../components/ui'
import { PreOrderForm } from '../components/forms'

type Tab = 'active' | 'delivered' | 'cancelled'

const waLink = (p: PreOrder) => {
  const num = p.phone.replace(/\D/g, '')
  const msg = `Hello ${p.customer.split(' ')[0]}, your ${p.itemName} has arrived at our shop. Balance to pay: ₹${p.total - p.advance}. Thank you!`
  return `https://wa.me/91${num.slice(-10)}?text=${encodeURIComponent(msg)}`
}

export default function PreOrders() {
  const db = useDB()
  const [tab, setTab] = useState<Tab>('active')
  const [newOpen, setNewOpen] = useState(false)
  const [deliver, setDeliver] = useState<PreOrder | null>(null)
  const [cancel, setCancel] = useState<PreOrder | null>(null)

  const sorted = useMemo(() => [...db.preorders].sort((a, b) => a.expectedDate.localeCompare(b.expectedDate)), [db.preorders])
  const toBuy = sorted.filter((p) => p.status === 'advance')
  const ready = sorted.filter((p) => p.status === 'bought')
  const delivered = sorted.filter((p) => p.status === 'delivered').reverse()
  const cancelled = sorted.filter((p) => p.status === 'cancelled').reverse()
  const held = [...toBuy, ...ready].reduce((s, p) => s + p.advance, 0)
  const toCollect = [...toBuy, ...ready].reduce((s, p) => s + p.total - p.advance, 0)

  return (
    <div>
      <PageHeader
        eyebrow="Customer orders"
        title="Pre-orders"
        subtitle="Items customers paid an advance for — buy from market, then hand over."
        action={<button className="btn-primary" onClick={() => setNewOpen(true)}><ClipboardPlus size={16} /> New pre-order</button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="To buy from market" value={String(toBuy.length)} icon={ShoppingBag} tone="amber" />
        <StatCard label="Ready to hand over" value={String(ready.length)} icon={Truck} tone="cyan" />
        <StatCard label="Advance held" value={rupee(held)} icon={HandCoins} tone="violet" />
        <StatCard label="Balance to collect" value={rupee(toCollect)} icon={ClipboardList} tone="green" />
      </div>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'active', label: `Active (${toBuy.length + ready.length})` },
          { value: 'delivered', label: `Delivered (${delivered.length})` },
          { value: 'cancelled', label: `Cancelled (${cancelled.length})` },
        ]}
      />

      {tab === 'active' && (
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <Column title="1 · Advance taken — buy from market" tone="amber" list={toBuy} empty="Nothing to buy right now" onDeliver={setDeliver} onCancel={setCancel} />
          <Column title="2 · Bought — waiting for customer" tone="blue" list={ready} empty="Nothing waiting for pickup" onDeliver={setDeliver} onCancel={setCancel} />
        </div>
      )}
      {tab === 'delivered' && <SimpleList list={delivered} />}
      {tab === 'cancelled' && <SimpleList list={cancelled} />}

      {newOpen && <PreOrderForm open onClose={() => setNewOpen(false)} />}
      {deliver && <DeliverModal p={deliver} onClose={() => setDeliver(null)} />}
      {cancel && <CancelModal p={cancel} onClose={() => setCancel(null)} />}
    </div>
  )
}

function Column({ title, tone, list, empty, onDeliver, onCancel }: { title: string; tone: 'amber' | 'blue'; list: PreOrder[]; empty: string; onDeliver: (p: PreOrder) => void; onCancel: (p: PreOrder) => void }) {
  return (
    <section>
      <h3 className={`mb-3 text-sm font-bold uppercase tracking-wide ${tone === 'amber' ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400'}`}>{title}</h3>
      <div className="space-y-3">
        {list.map((p) => <OrderCard key={p.id} p={p} onDeliver={() => onDeliver(p)} onCancel={() => onCancel(p)} />)}
        {list.length === 0 && <div className="card"><Empty icon={Check} title={empty} /></div>}
      </div>
    </section>
  )
}

function OrderCard({ p, onDeliver, onCancel }: { p: PreOrder; onDeliver: () => void; onCancel: () => void }) {
  const today = dayKey(new Date())
  const due = dayKey(p.expectedDate)
  const overdue = due < today
  const dueToday = due === today
  return (
    <div className="card p-4">
      <div className="flex gap-3">
        <CatTile category={p.category} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{p.itemName}</p>
          <p className="muted mt-0.5 text-sm">{p.customer} · {p.phone}</p>
        </div>
        {overdue ? <Badge tone="rose">Overdue</Badge> : dueToday ? <Badge tone="amber">Due today</Badge> : <Badge><CalendarClock size={12} /> {fmtDate(p.expectedDate)}</Badge>}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs dark:bg-white/5">
        <div><p className="muted">Total</p><p className="text-sm font-bold">{rupee(p.total)}</p></div>
        <div><p className="muted">Advance</p><p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{rupee(p.advance)}</p></div>
        <div><p className="muted">Balance</p><p className="text-sm font-bold text-amber-600 dark:text-amber-400">{rupee(p.total - p.advance)}</p></div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {p.status === 'advance' && (
          <button className="btn-primary flex-1 py-2" onClick={() => setPreOrderStatus(p.id, 'bought')}><ShoppingBag size={15} /> Bought from market</button>
        )}
        {p.status === 'bought' && (
          <>
            <button className="btn-primary flex-1 py-2" onClick={onDeliver}><Check size={15} /> Hand over</button>
            <a className="btn bg-emerald-500 py-2 text-white hover:bg-emerald-600" href={waLink(p)} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>
          </>
        )}
        <a className="btn-ghost px-3 py-2" href={`tel:${p.phone}`} title="Call"><Phone size={15} /></a>
        <button className="btn-ghost px-3 py-2 text-rose-600 dark:text-rose-400" onClick={onCancel} title="Cancel"><XCircle size={15} /></button>
      </div>
    </div>
  )
}

function SimpleList({ list }: { list: PreOrder[] }) {
  if (!list.length) return <div className="card mt-4"><Empty icon={ClipboardList} title="Nothing here yet" /></div>
  return (
    <div className="card mt-4 divide-y divide-slate-100 dark:divide-white/5">
      {list.map((p) => (
        <div key={p.id} className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="truncate font-semibold">{p.itemName}</p>
            <p className="muted text-sm">{p.customer} · ordered {fmtDate(p.createdAt)}{p.deliveredAt ? ` · given ${fmtDate(p.deliveredAt)}` : ''}</p>
          </div>
          <div className="text-right">
            <p className="font-bold">{rupee(p.total)}</p>
            {p.status === 'delivered' ? <Badge tone="green">Delivered</Badge> : <Badge tone="rose">Cancelled</Badge>}
          </div>
        </div>
      ))}
    </div>
  )
}

function DeliverModal({ p, onClose }: { p: PreOrder; onClose: () => void }) {
  const [pay, setPay] = useState<PaymentMode>('cash')
  return (
    <Modal
      open
      onClose={onClose}
      title="Hand over to customer"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Back</button>
          <button className="btn-primary" onClick={() => { setPreOrderStatus(p.id, 'delivered', pay); onClose() }}>Collect {rupee(p.total - p.advance)} & finish</button>
        </>
      }
    >
      <p className="font-semibold">{p.itemName}</p>
      <p className="muted text-sm">{p.customer}</p>
      <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm dark:bg-white/5">
        <div className="flex justify-between"><span>Total price</span><b>{rupee(p.total)}</b></div>
        <div className="flex justify-between"><span>Advance already paid</span><b className="text-emerald-600">− {rupee(p.advance)}</b></div>
        <div className="flex justify-between border-t border-slate-200 pt-2 text-base dark:border-white/10"><span>Collect now</span><b>{rupee(p.total - p.advance)}</b></div>
      </div>
      <div className="mt-4"><span className="label">Balance paid by</span>
        <Segmented value={pay} onChange={setPay} options={[{ value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }]} />
      </div>
      <p className="muted mt-3 text-xs">A sale of {rupee(p.total)} will be added to the ledger automatically.</p>
    </Modal>
  )
}

function CancelModal({ p, onClose }: { p: PreOrder; onClose: () => void }) {
  const [refund, setRefund] = useState(true)
  return (
    <Modal
      open
      onClose={onClose}
      title="Cancel pre-order?"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Keep it</button>
          <button className="btn-danger" onClick={() => { setPreOrderStatus(p.id, 'cancelled', 'cash', refund); onClose() }}>Cancel order</button>
        </>
      }
    >
      <p className="font-semibold">{p.itemName}</p>
      <p className="muted text-sm">{p.customer} · advance {rupee(p.advance)}</p>
      <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
        Advance of {rupee(p.advance)} returned to customer (recorded in ledger)
      </label>
    </Modal>
  )
}
