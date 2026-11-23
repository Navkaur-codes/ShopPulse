import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Boxes, MapPin, Minus, PackagePlus, Pencil, Plus, Search, Truck, AlertTriangle, IndianRupee } from 'lucide-react'
import type { Category, Product } from '../types'
import { CATEGORIES } from '../types'
import { adjustQty, compatLabel, stockStatus, useDB } from '../lib/db'
import { number, rupee } from '../lib/format'
import { CatTile, Empty, PageHeader, Segmented, StatCard, StockBadge, StockMeter } from '../components/ui'
import { ProductForm, RestockForm } from '../components/forms'

type Filter = 'all' | 'low' | 'out'

export default function Inventory() {
  const db = useDB()
  const [params] = useSearchParams()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Category | ''>('')
  const [filter, setFilter] = useState<Filter>((params.get('filter') as Filter) || 'all')
  const [edit, setEdit] = useState<Product | 'new' | null>(null)
  const [restockP, setRestockP] = useState<Product | null>(null)

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return db.products.filter((p) => {
      if (cat && p.category !== cat) return false
      const s = stockStatus(p)
      if (filter === 'low' && s === 'ok') return false
      if (filter === 'out' && s !== 'out') return false
      const hay = `${p.name} ${p.category} ${p.location} ${compatLabel(p, db.models)}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
  }, [db, q, cat, filter])

  const stockValue = db.products.reduce((s, p) => s + p.cost * p.qty, 0)
  const sellValue = db.products.reduce((s, p) => s + p.price * p.qty, 0)
  const pieces = db.products.reduce((s, p) => s + p.qty, 0)
  const lowCount = db.products.filter((p) => stockStatus(p) !== 'ok').length

  return (
    <div>
      <PageHeader
        eyebrow="Shop stock"
        title="Inventory"
        subtitle="Every item in the shop, with price, quantity and location."
        action={<button className="btn-primary" onClick={() => setEdit('new')}><PackagePlus size={16} /> Add item</button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Items listed" value={number(db.products.length)} icon={Boxes} tone="brand" hint={`${number(pieces)} pieces in shop`} />
        <StatCard label="Stock value (cost)" value={rupee(stockValue)} icon={IndianRupee} tone="cyan" hint="money in stock" />
        <StatCard label="Stock value (MRP)" value={rupee(sellValue)} icon={IndianRupee} tone="green" hint={`${rupee(sellValue - stockValue)} potential profit`} />
        <StatCard label="Need restock" value={String(lowCount)} icon={AlertTriangle} tone="rose" hint="low or out of stock" />
      </div>

      <div className="card mb-4 space-y-3 p-3 sm:p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder="Search name, model, rack…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value as Category | '')}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'low', label: 'Low & out' }, { value: 'out', label: 'Out of stock' }]} />
      </div>

      <p className="muted mb-2 text-sm">{list.length} items</p>

      {/* Desktop table */}
      <div className="card hidden overflow-hidden md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3 text-right">Cost</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3 text-center">Qty</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {list.map((p) => {
              return (
                <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[.02]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <CatTile category={p.category} size="sm" />
                      <div className="min-w-0">
                        <p className="font-semibold">{p.name}</p>
                        <p className="muted max-w-md truncate text-xs">{p.category} · {compatLabel(p, db.models)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="muted whitespace-nowrap px-4 py-3">{p.location}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{rupee(p.cost)}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{rupee(p.price)}</td>
                  <td className="px-4 py-3"><QtyStepper p={p} /></td>
                  <td className="px-4 py-3"><StockBadge product={p} /><div className="mt-1.5 w-28"><StockMeter product={p} /></div></td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" title="Restock" onClick={() => setRestockP(p)}><Truck size={16} /></button>
                    <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" title="Edit" onClick={() => setEdit(p)}><Pencil size={16} /></button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {list.length === 0 && <Empty icon={Boxes} title="No items match" />}
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {list.map((p) => {
          return (
            <div key={p.id} className="card p-3.5">
              <div className="flex gap-3">
                <CatTile category={p.category} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{p.name}</p>
                  <p className="muted mt-0.5 flex items-center gap-1 text-xs"><MapPin size={12} /> {p.location}</p>
                </div>
                <div className="text-right">
                  <p className="font-extrabold tabular-nums">{rupee(p.price)}</p>
                  <p className="muted text-xs">cost {rupee(p.cost)}</p>
                </div>
              </div>
              <div className="mt-3"><StockMeter product={p} /></div>
              <div className="mt-3 flex items-center gap-2">
                <StockBadge product={p} />
                <div className="ml-auto flex items-center gap-1">
                  <QtyStepper p={p} />
                  <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" onClick={() => setRestockP(p)}><Truck size={16} /></button>
                  <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" onClick={() => setEdit(p)}><Pencil size={16} /></button>
                </div>
              </div>
            </div>
          )
        })}
        {list.length === 0 && <div className="card"><Empty icon={Boxes} title="No items match" /></div>}
      </div>

      {edit && <ProductForm open onClose={() => setEdit(null)} product={edit === 'new' ? undefined : edit} />}
      {restockP && <RestockForm open onClose={() => setRestockP(null)} product={restockP} />}
    </div>
  )
}

function QtyStepper({ p }: { p: Product }) {
  return (
    <div className="mx-auto flex w-fit items-center rounded-lg border border-slate-200 dark:border-white/10">
      <button className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white" onClick={() => adjustQty(p.id, -1)} aria-label="Decrease"><Minus size={14} /></button>
      <span className="w-8 text-center text-sm font-bold tabular-nums">{p.qty}</span>
      <button className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white" onClick={() => adjustQty(p.id, 1)} aria-label="Increase"><Plus size={14} /></button>
    </div>
  )
}
