import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { api, useData } from '../../ports'
import { rupees } from '../../lib/format'
import { NewCustomerSheet } from '../../components/customers'
import { Btn, Card, Pill, Row, SearchBox, Segmented } from '../../components/ui'
import { UdharList } from './udhar'

// The worker only searches (at most 30 people from the server); the full list and history are owner-only.
export default function WorkerCustomersPage() {
  const [seg, setSeg] = useState<'all' | 'udhar'>('all')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const udhar = useData(() => api.udhar.list())
  const found = useData(() => api.customers.search(q), [q])
  const udharCount = udhar.data ? new Set(udhar.data.map((u) => u.customerId)).size : 0
  return (
    <div>
      <Segmented value={seg} onChange={setSeg} options={[{ value: 'all', label: 'All' }, { value: 'udhar', label: `Udhar (${udharCount})` }]} />
      <div className="mt-4">
        {seg === 'udhar' ? <UdharList /> : (
          <>
            <div className="flex gap-2">
              <div className="flex-1"><SearchBox value={q} onChange={setQ} placeholder="Name or number" /></div>
              <Btn variant="primary" aria-label="Add customer" onClick={() => setAdding(true)}><UserPlus size={18} /></Btn>
            </div>
            <Card className="mt-3">
              {found.data?.map((c) => <Row key={c.id} title={c.name} sub={<span className="num">+91 {c.phone}</span>} right={c.udhar > 0 && <Pill tone="bad">Udhar {rupees(c.udhar)}</Pill>} />)}
              {found.data && !found.data.length && <div className="p-4 text-muted">No one found.</div>}
              {found.error && <div className="p-4 text-bad">{found.error}</div>}
            </Card>
          </>
        )}
      </div>
      {adding && <NewCustomerSheet onClose={() => setAdding(false)} onSaved={() => setAdding(false)} />}
    </div>
  )
}
