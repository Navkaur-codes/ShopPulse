import { useState } from 'react'
import { api, useData } from '../../ports'
import { ReorderList } from '../../components/orders'
import { Segmented } from '../../components/ui'
import { PreorderList } from './preorders'

export default function OrdersPage() {
  const [seg, setSeg] = useState<'pre' | 're'>('pre')
  const pre = useData(() => api.preorders.list())
  const re = useData(() => api.reorders.list())
  const open = pre.data?.filter((p) => p.status !== 'delivered').length ?? 0
  return (
    <div>
      <Segmented value={seg} onChange={setSeg} options={[{ value: 'pre', label: `Pre-orders (${open})` }, { value: 're', label: `Reorder (${re.data?.length ?? 0})` }]} />
      <div className="mt-4">{seg === 'pre' ? <PreorderList /> : <ReorderList />}</div>
    </div>
  )
}
