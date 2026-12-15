import { useState } from 'react'
import { FileSpreadsheet, Plus } from 'lucide-react'
import { api, useData } from '../../ports'
import { CostReveal } from '../../components/CostReveal'
import { AddReorderSheet, ReorderList } from '../../components/orders'
import { StockBrowser } from '../../components/stock'
import { Btn, Loading, Segmented } from '../../components/ui'
import { AddItemSheet } from './AddItemSheet'
import { ImportSheet } from './ImportSheet'
import { DoneSheet, ItemSheet, RestockSheet } from './StockSheets'

type Open = { kind: 'add'; name: string } | { kind: 'import' } | { kind: 'restock' | 'detail' | 'reorder'; itemId: string } | { kind: 'done'; id: string }

export default function OwnerStockPage() {
  const items = useData(() => api.catalog.items())
  const cats = useData(() => api.catalog.categories())
  const reorders = useData(() => api.reorders.list())
  const [seg, setSeg] = useState<'items' | 'reorder'>('items')
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)
  if (!items.data || !cats.data || !reorders.data) return <Loading error={items.error ?? cats.error ?? reorders.error} />

  // Sheets get the live item, so they show changes made while open.
  const item = (id: string) => items.data!.find((i) => i.id === id)
  const openItem = open && 'itemId' in open ? item(open.itemId) : undefined
  const doneFor = open?.kind === 'done' ? reorders.data.find((r) => r.id === open.id) : undefined

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <Btn variant="primary" onClick={() => setOpen({ kind: 'add', name: '' })}><Plus size={18} />Add item</Btn>
        <Btn onClick={() => setOpen({ kind: 'import' })}><FileSpreadsheet size={18} />Import Excel</Btn>
      </div>
      <div className="mt-3">
        <Segmented value={seg} onChange={setSeg} options={[{ value: 'items', label: `Items (${items.data.length})` }, { value: 'reorder', label: `Reorder (${reorders.data.length})` }]} />
      </div>
      <div className="mt-3">
        {seg === 'items' ? (
          <StockBrowser onRow={(it) => setOpen({ kind: 'detail', itemId: it.id })}
            extra={(it) => (
              // Taps here act on the buttons, not the row.
              <div className="mt-1 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                <CostReveal name={it.name} target={{ kind: 'item', id: it.id }} />
                <Btn size="sm" onClick={() => setOpen({ kind: 'restock', itemId: it.id })}>Restock</Btn>
              </div>
            )} />
        ) : <ReorderList onDone={(id) => setOpen({ kind: 'done', id })} />}
      </div>
      {open?.kind === 'add' && <AddItemSheet initialName={open.name} onClose={close} />}
      {open?.kind === 'import' && <ImportSheet onClose={close} />}
      {open?.kind === 'detail' && openItem && (
        <ItemSheet item={openItem} cats={cats.data} onClose={close} onAction={(kind) => setOpen({ kind, itemId: openItem.id })} />
      )}
      {open?.kind === 'restock' && openItem && <RestockSheet item={openItem} onClose={close} />}
      {open?.kind === 'reorder' && openItem && <AddReorderSheet item={openItem} onClose={close} />}
      {doneFor && (
        <DoneSheet reorder={doneFor} item={doneFor.itemId ? item(doneFor.itemId) : undefined} onClose={close}
          onNewItem={(name) => setOpen({ kind: 'add', name })} />
      )}
    </div>
  )
}
