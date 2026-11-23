import { useState, type ReactNode } from 'react'
import type { Item, PriceCode } from '../contracts'
import { api, useData } from '../ports'
import { searchItems, stockState, type StockState } from '../lib/logic'
import { Btn, Card, CategoryFilter, Empty, Label, Loading, Pill, QtyPill, Row, SearchBox, Segmented, Sheet, cx } from './ui'

const PAGE = 40

function useItemFilter() {
  const items = useData(() => api.catalog.items())
  const cats = useData(() => api.catalog.categories())
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const list = items.data && cats.data ? searchItems(items.data, cats.data, q).filter((i) => !cat || i.categoryId === cat) : undefined
  const catName = (id: string) => cats.data?.find((c) => c.id === id)?.name ?? ''
  const filters = (
    <>
      <SearchBox value={q} onChange={setQ} placeholder="Search phone model or item, e.g. note 13" />
      <CategoryFilter cats={cats.data ?? []} cat={cat} onChange={setCat} />
    </>
  )
  return { list, catName, filters, error: items.error ?? cats.error }
}

/** Stock list for worker and owner. `extra` adds actions under a row. */
export function StockBrowser({ extra, onRow }: { extra?: (it: Item) => ReactNode; onRow?: (it: Item) => void }) {
  const { list, catName, filters, error } = useItemFilter()
  const [st, setSt] = useState<'all' | StockState>('all')
  const [limit, setLimit] = useState(PAGE)
  const shown = list && (st === 'all' ? list : list.filter((i) => stockState(i) === st))
  return (
    <div>
      <div className="space-y-2.5">
        {filters}
        <Segmented value={st} onChange={setSt} options={[{ value: 'all', label: 'All' }, { value: 'in', label: 'In stock' }, { value: 'low', label: 'Low' }, { value: 'out', label: 'Out' }]} />
      </div>
      {!shown ? <div className="mt-3"><Loading error={error} /></div> : (
        <>
          <div className="mb-2 mt-3"><Label>{shown.length} items</Label></div>
          {shown.length ? (
            <Card>
              {shown.slice(0, limit).map((it) => (
                <Row key={it.id} onClick={onRow && (() => onRow(it))} title={it.name}
                  sub={<>{catName(it.categoryId)} · {it.location}{it.codes.length > 0 && <> · codes {it.codes.map((c) => c.code).join(', ')}</>}</>}
                  right={<QtyPill item={it} />}>
                  {extra?.(it)}
                </Row>
              ))}
            </Card>
          ) : <Empty text="Nothing matches. Try another model or clear the filters." />}
          {shown.length > limit && <Btn block className="mt-3" onClick={() => setLimit(limit + PAGE)}>Show more ({shown.length - limit})</Btn>}
        </>
      )}
    </div>
  )
}

/** Pick an item (and its quality, for a coded item). Out-of-stock items can't be picked unless `allowOut`. */
export function ItemPickerSheet({ onClose, onPick, allowOut, title = 'Pick item' }: { onClose: () => void; onPick: (it: Item, code: PriceCode | null) => void; allowOut?: boolean; title?: string }) {
  const { list, catName, filters, error } = useItemFilter()
  const [codeFor, setCodeFor] = useState<Item | null>(null)
  const pick = (it: Item, code: PriceCode | null) => { onPick(it, code); onClose() }
  return (
    <Sheet onClose={onClose} title={codeFor ? 'Pick quality' : title} onBack={codeFor ? () => setCodeFor(null) : undefined}>
      {codeFor ? (
        <Card>
          {codeFor.codes.map((c) => {
            const out = (c.qty ?? 1) <= 0 && !allowOut
            return <Row key={c.code} title={<><b className="num">{c.code}</b> · {c.label}</>} sub={codeFor.name}
              right={c.qty != null && (c.qty > 0 ? <Pill tone={c.qty <= 1 ? 'warn' : 'ok'}>{c.qty} left</Pill> : <Pill tone="bad">Out</Pill>)}
              onClick={out ? undefined : () => pick(codeFor, c)} />
          })}
        </Card>
      ) : (
        <>
          <div className="sticky top-0 z-10 space-y-2 bg-card pb-2">{filters}</div>
          {!list ? <Loading error={error} /> : (
            <Card>
              {list.slice(0, 60).map((it) => {
                const out = it.qty <= 0 && !allowOut
                return <Row key={it.id} title={<span className={cx(out && 'text-muted')}>{it.name}</span>}
                  sub={<>{catName(it.categoryId)} · {it.location} · {it.codes.length ? `${it.codes.length} qualities` : `₹${it.price}`}</>}
                  right={<QtyPill item={it} />}
                  onClick={out ? undefined : () => (it.codes.length ? setCodeFor(it) : pick(it, null))} />
              })}
              {!list.length && <div className="p-4 text-muted">Nothing found.</div>}
            </Card>
          )}
        </>
      )}
    </Sheet>
  )
}
