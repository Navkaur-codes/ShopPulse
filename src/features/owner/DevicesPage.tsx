import { api, useData } from '../../ports'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Loading, Pill, Row } from '../../components/ui'
import { dateShort, time } from '../../lib/format'

export default function DevicesPage() {
  const { toast } = useApp()
  const { data, error } = useData(() => api.devices.list())
  const run = async (call: () => Promise<void>, done: string) => {
    try { await call(); toast(done) } catch (e) { toast(errorText(e)) }
  }
  if (!data) return <Loading error={error} />
  return (
    <div>
      <Card>
        {data.map((x) => (
          <Row key={x.id} title={x.name} sub={`${x.who} · last seen ${dateShort(x.lastSeen)} ${time(x.lastSeen)}`}
            right={x.current ? <Pill tone="accent">This device</Pill> : <Btn size="sm" variant="danger" onClick={() => run(() => api.devices.logout(x.id), `Logged out · ${x.name}`)}>Log out</Btn>} />
        ))}
      </Card>
      <Btn variant="danger" block className="mt-3" disabled={data.every((x) => x.current)} onClick={() => run(() => api.devices.logoutOthers(), 'Logged out all other devices')}>Log out all other devices</Btn>
    </div>
  )
}
