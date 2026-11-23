import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ClipboardPlus, MapPin, PackageSearch, Search, Smartphone, X, Zap } from 'lucide-react'
import type { Category, PhoneModel, Product } from '../types'
import { CATEGORIES } from '../types'
import { fitsModel, stockStatus, useDB } from '../lib/db'
import { rupee } from '../lib/format'
import { Badge, Card, CatTile, Empty, StockBadge, StockMeter } from '../components/ui'
import { brandFor, iconFor } from '../components/icons'
import { PreOrderForm, type PreOrderPrefill } from '../components/forms'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Categories every phone model is expected to have stocked. */
const CORE: Category[] = ['Tempered Glass', 'Cover', 'Battery', 'Display']

export default function StockFinder() {
  const db = useDB()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [brand, setBrand] = useState('')
  const [cats, setCats] = useState<Category[]>([])
  const [inStockOnly, setInStockOnly] = useState(false)
  const [preorder, setPreorder] = useState<PreOrderPrefill | null>(null)

  const modelId = params.get('model') ?? ''
  const model = db.models.find((m) => m.id === modelId)
  const setModel = (m?: PhoneModel) => {
    setParams(m ? { model: m.id } : {})
    setQ('')
    setCats([])
  }

  const brands = [...new Set(db.models.map((m) => m.brand))]

  const modelMatches = useMemo(() => {
    const s = norm(q)
    return db.models.filter((m) => (!brand || m.brand === brand) && (!s || norm(m.brand + m.name).includes(s) || norm(m.name).includes(s)))
  }, [q, brand, db.models])

  const textMatches = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return []
    return db.products.filter((p) => words.every((w) => (p.name + ' ' + p.category).toLowerCase().includes(w)))
  }, [q, db.products])

  const items = useMemo(() => {
    let list: Product[] = model ? db.products.filter((p) => fitsModel(p, model)) : q.trim() ? textMatches : []
    if (cats.length) list = list.filter((p) => cats.includes(p.category))
    if (inStockOnly) list = list.filter((p) => p.qty > 0)
    const rank = (p: Product) => (p.compat.kind === 'models' ? 0 : p.compat.kind === 'connector' ? 1 : 2)
    return [...list].sort((a, b) => rank(a) - rank(b) || b.qty - a.qty)
  }, [model, db.products, textMatches, q, cats, inStockOnly])

  const grouped = useMemo(() => {
    const g = new Map<Category, Product[]>()
    items.forEach((p) => g.set(p.category, [...(g.get(p.category) ?? []), p]))
    return CATEGORIES.filter((c) => g.has(c)).map((c) => ({ category: c, items: g.get(c)! }))
  }, [items])

  const missing = model ? CORE.filter((c) => !db.products.some((p) => p.category === c && p.compat.kind === 'models' && fitsModel(p, model))) : []
  const fitting = model ? db.products.filter((p) => fitsModel(p, model)) : []
  const showModelPicker = !model && (q.trim() || brand)

  return (
    <div>
      {/* Search hero */}
      <div className="relative overflow-hidden rounded-[32px] bg-[#0b0e24] p-5 text-white shadow-2xl shadow-brand-900/30 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-cyan-600/80 via-brand-700/80 to-violet-700/80" />
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
        <div className="pointer-events-none absolute -left-16 -bottom-20 h-64 w-64 rounded-full bg-cyan-300/30 blur-3xl" />

        <div className="relative">
          {model ? (
            <div className="flex flex-wrap items-center gap-4">
              <span className={`grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-gradient-to-br font-display text-2xl font-extrabold text-white shadow-xl ring-4 ring-white/20 ${brandFor(model.brand)}`}>
                {model.brand[0]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-[.14em] text-white/70">{model.brand} · {model.connector} port</p>
                <p className="truncate font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{model.name}</p>
              </div>
              <button onClick={() => setModel()} className="btn bg-white/15 text-white ring-1 ring-white/25 backdrop-blur hover:bg-white/25"><X size={16} /> Change phone</button>
              <div className="flex w-full flex-wrap gap-2 text-sm">
                <span className="rounded-full bg-white/15 px-3 py-1 font-semibold backdrop-blur">{fitting.filter((p) => p.qty > 0).length} items in stock</span>
                <span className="rounded-full bg-white/15 px-3 py-1 font-semibold backdrop-blur">{fitting.filter((p) => stockStatus(p) === 'low').length} running low</span>
                <span className="rounded-full bg-white/15 px-3 py-1 font-semibold backdrop-blur">{fitting.filter((p) => p.qty === 0).length} out of stock</span>
              </div>
            </div>
          ) : (
            <>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[.14em] backdrop-blur"><Zap size={12} className="text-amber-300" /> Stock finder</p>
              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Which phone is it for?</h1>
              <p className="mt-1 text-sm text-white/75 sm:text-base">Type a model — see every glass, cover and accessory that fits, and exactly where it's kept.</p>
              <div className="relative mt-5">
                <Search size={22} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="h-16 w-full rounded-3xl border-0 bg-white pl-14 pr-5 text-lg font-semibold text-slate-900 shadow-2xl outline-none ring-4 ring-white/20 placeholder:font-medium placeholder:text-slate-400 focus:ring-white/40"
                  placeholder="Note 13, iPhone 15, Galaxy A15…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
                {brands.map((b) => (
                  <button
                    key={b}
                    onClick={() => setBrand(brand === b ? '' : b)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-sm font-bold transition ${brand === b ? 'bg-white text-slate-900 shadow-lg' : 'bg-white/15 text-white backdrop-blur hover:bg-white/25'}`}
                  >
                    <span className={`grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br text-[11px] font-extrabold text-white ${brandFor(b)}`}>{b[0]}</span>
                    {b}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Model suggestions */}
      {showModelPicker && modelMatches.length > 0 && (
        <div className="mt-6">
          <p className="label">Phone models</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {modelMatches.slice(0, 15).map((m) => <ModelCard key={m.id} m={m} onPick={() => setModel(m)} />)}
          </div>
        </div>
      )}

      {!model && !q.trim() && !brand && (
        <div className="mt-6">
          <p className="label">Popular in the shop</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {['redmi-note-13', 'apple-iphone-15', 'samsung-galaxy-a15', 'vivo-y28', 'oneplus-nord-ce-4', 'realme-narzo-70'].map((id) => {
              const m = db.models.find((x) => x.id === id)
              return m && <ModelCard key={id} m={m} onPick={() => setModel(m)} />
            })}
          </div>
          <Card className="mt-6">
            <Empty icon={PackageSearch} title="No more digging through the shop">
              Pick a phone model to see every glass, cover, charger and accessory that fits it, how many are left, and exactly which rack or box it's in.
            </Empty>
          </Card>
        </div>
      )}

      {/* Results */}
      {(model || (q.trim() && textMatches.length > 0)) && (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto pb-1">
              {CATEGORIES.filter((c) => (model ? fitting.some((p) => p.category === c) : textMatches.some((p) => p.category === c))).map((c) => {
                const I = iconFor(c)
                const on = cats.includes(c)
                return (
                  <button key={c} className={on ? 'chip-on' : 'chip-off'} onClick={() => setCats(on ? cats.filter((x) => x !== c) : [...cats, c])}>
                    <I size={14} /> {c}
                  </button>
                )
              })}
            </div>
            <button
              onClick={() => setInStockOnly(!inStockOnly)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${inStockOnly ? 'border-emerald-500 bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'border-slate-200 bg-white/80 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'}`}
            >
              <span className={`h-2 w-2 rounded-full ${inStockOnly ? 'bg-white' : 'bg-emerald-500'}`} /> In stock only
            </button>
          </div>

          {missing.length > 0 && !cats.length && (
            <div className="relative mt-4 flex animate-fade-up flex-wrap items-center gap-4 overflow-hidden rounded-3xl border border-amber-300/50 bg-gradient-to-r from-amber-50 to-orange-50 p-4 dark:border-amber-400/20 dark:from-amber-500/10 dark:to-orange-500/5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/30"><ClipboardPlus size={20} /></span>
              <p className="min-w-[200px] flex-1 text-sm text-amber-900 dark:text-amber-100">
                <b>Not stocked for this phone:</b> {missing.join(', ')}. Take a small advance and get it from the market.
              </p>
              <button className="btn bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-orange-500/30" onClick={() => setPreorder({ modelId: model!.id, category: missing[0], itemName: missing[0] })}>
                Take pre-order
              </button>
            </div>
          )}

          <div className="mt-6 space-y-7">
            {grouped.map((g) => (
              <section key={g.category}>
                <h3 className="mb-3 flex items-center gap-2.5 text-base font-bold">
                  <CatTile category={g.category} size="sm" /> {g.category}
                  <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">{g.items.length}</span>
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {g.items.map((p) => (
                    <ItemCard key={p.id} p={p} onPreorder={() => setPreorder({ itemName: p.name, category: p.category, modelId: model?.id, price: p.price, cost: p.cost })} />
                  ))}
                </div>
              </section>
            ))}
            {grouped.length === 0 && <Card><Empty icon={PackageSearch} title="Nothing matches these filters" /></Card>}
          </div>
        </>
      )}

      {!model && q.trim() && textMatches.length === 0 && modelMatches.length === 0 && (
        <Card className="mt-6">
          <Empty icon={PackageSearch} title={`No item or model matches “${q}”`}>
            <button className="btn-primary mt-4" onClick={() => setPreorder({ itemName: q })}><ClipboardPlus size={16} /> Take a pre-order for it</button>
          </Empty>
        </Card>
      )}

      {preorder && <PreOrderForm open onClose={() => setPreorder(null)} prefill={preorder} />}
    </div>
  )
}

function ModelCard({ m, onPick }: { m: PhoneModel; onPick: () => void }) {
  const db = useDB()
  const inStock = db.products.filter((p) => p.compat.kind === 'models' && fitsModel(p, m) && p.qty > 0).length
  return (
    <button onClick={onPick} className="card card-hover group flex animate-fade-up items-center gap-3 p-3 text-left">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br font-display text-lg font-extrabold text-white shadow-lg transition group-hover:scale-105 ${brandFor(m.brand)}`}>
        {m.brand[0]}
      </span>
      <div className="min-w-0">
        <p className="muted text-[10px] font-bold uppercase tracking-wider">{m.brand}</p>
        <p className="truncate text-sm font-extrabold">{m.name}</p>
        <p className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"><Smartphone size={10} /> {inStock} items</p>
      </div>
    </button>
  )
}

function ItemCard({ p, onPreorder }: { p: Product; onPreorder: () => void }) {
  const s = stockStatus(p)
  return (
    <div className={`card card-hover flex animate-fade-up flex-col gap-3 p-4 ${s === 'out' ? 'opacity-80' : ''}`}>
      <div className="flex gap-3">
        <div className={s === 'out' ? 'grayscale' : ''}><CatTile category={p.category} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-snug">{p.name}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <StockBadge product={p} />
            {p.compat.kind !== 'models' && <Badge tone="violet">{p.compat.kind === 'universal' ? 'Fits all' : p.compat.connector}</Badge>}
          </div>
        </div>
        <p className="font-display text-lg font-extrabold tabular-nums">{rupee(p.price)}</p>
      </div>
      <StockMeter product={p} />
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 dark:bg-white/5 dark:text-slate-300">
          <MapPin size={12} className="text-brand-500" /> {p.location}
        </span>
        {s === 'out' && (
          <button onClick={onPreorder} className="rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-xs font-extrabold text-white shadow-md shadow-orange-500/30">Pre-order</button>
        )}
      </div>
    </div>
  )
}
