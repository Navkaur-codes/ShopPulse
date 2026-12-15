import { useState } from 'react'
import type { AuditKind } from '../../contracts'
import { api, useData } from '../../ports'
import { Card, Chip, ChipRow, Label, Loading, Row } from '../../components/ui'
import { dateShort, time } from '../../lib/format'

const KINDS: [AuditKind | 'all', string][] = [['all', 'All'], ['login', 'Logins'], ['cost', 'Cost reveals'], ['pin', 'PIN'], ['edit', 'Price edits']]

export default function ActivityPage() {
  const [kind, setKind] = useState<AuditKind | 'all'>('all')
  const { data, error } = useData(() => api.audit.list())
  const list = data?.filter((a) => kind === 'all' || a.kind === kind)
  return (
    <div>
      <ChipRow>{KINDS.map(([k, l]) => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{l}</Chip>)}</ChipRow>
      {!list ? <Loading error={error} /> : (
        <Card className="mt-3">
          {list.map((a) => <Row key={a.id} tone={a.bad ? 'bad' : undefined} title={a.what} sub={<span className="num">{a.who} · {dateShort(a.ts)} {time(a.ts)}</span>} />)}
          {!list.length && <div className="p-4 text-muted">Nothing here yet.</div>}
        </Card>
      )}
      <div className="mt-2"><Label>Nobody can edit or delete the log.</Label></div>
    </div>
  )
}
