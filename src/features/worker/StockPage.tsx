import { useState } from 'react'
import type { Item } from '../../contracts'
import { Btn } from '../../components/ui'
import { StockBrowser } from '../../components/stock'
import { AddReorderSheet, NewPreorderSheet } from '../../components/orders'

export default function StockPage() {
  const [sheet, setSheet] = useState<{ kind: 'reorder' | 'pre'; item: Item } | null>(null)
  return (
    <>
      <StockBrowser extra={(item) => item.qty <= 0 && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Btn size="sm" onClick={() => setSheet({ kind: 'reorder', item })}>Add to reorder</Btn>
          <Btn size="sm" variant="soft" onClick={() => setSheet({ kind: 'pre', item })}>Pre-order</Btn>
        </div>
      )} />
      {sheet?.kind === 'reorder' && <AddReorderSheet item={sheet.item} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'pre' && <NewPreorderSheet item={sheet.item} onClose={() => setSheet(null)} />}
    </>
  )
}
