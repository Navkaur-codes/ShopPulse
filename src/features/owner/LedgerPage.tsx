import { useState } from 'react'
import { api, useData } from '../../ports'
import { Btn, Card, Empty, Loading, Money, Pill, Row, Section, cx } from '../../components/ui'
import { ExpenseSheet } from '../../components/sheets'
import { addDays, dateShort, dayKey, fromKey, time } from '../../lib/format'
import { byDay, ledgerEntries } from './ledger'

const DAYS = 7

export default function LedgerPage() {
  const [adding, setAdding] = useState(false)
  const from = fromKey(dayKey(addDays(new Date(), 1 - DAYS))).toISOString()
  const to = fromKey(dayKey(addDays(new Date(), 1))).toISOString()
  const { data, error } = useData(() => api.owner.period(from, to))
  const days = data && byDay(ledgerEntries(data))
  return (
    <div>
      <Btn variant="primary" block onClick={() => setAdding(true)}>Add expense</Btn>
      {!days ? <Loading error={error} /> : days.map((d) => (
        <Section key={d.day} title={dateShort(fromKey(d.day))} right={<span className="text-[13px] text-muted">in <Money v={d.in} /> · out <Money v={d.out} /></span>}>
          <Card>
            {d.entries.map((e, i) => (
              <Row key={i} title={e.text} sub={<span className="num">{time(e.ts)}</span>}
                right={<div className="flex flex-col items-end gap-1"><Money v={e.amt} className={cx('font-semibold', e.amt < 0 && 'text-bad')} /><Pill tone={e.tone}>{e.kind}</Pill></div>} />
            ))}
          </Card>
        </Section>
      ))}
      {days && !days.length && <div className="mt-4"><Empty text={`Nothing in the last ${DAYS} days.`} /></div>}
      {adding && <ExpenseSheet onClose={() => setAdding(false)} />}
    </div>
  )
}
