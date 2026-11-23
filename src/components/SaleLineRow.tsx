import type { OwnerLine, Sale, SaleLine } from '../contracts'
import { time } from '../lib/format'
import { belowMin, KIND_LABEL, lineProfit, lineTotal } from '../lib/logic'
import { Money, Row, cx } from './ui'

/** One line of a bill. Owner lines (with cost) also show the worker, the profit and the below-minimum flag. */
export function SaleLineRow({ s, l }: { s: Pick<Sale, 'ts' | 'workerName' | 'customerName' | 'pay'>; l: SaleLine | OwnerLine }) {
  const owner = 'cost' in l
  const below = owner && belowMin(l)
  return (
    <Row tone={below ? 'bad' : undefined}
      title={<>{l.name}{l.code && <span className="text-muted"> · {l.code}</span>}{l.qty > 1 && <span className="text-muted"> ×{l.qty}</span>}</>}
      sub={<span className="num">{time(s.ts)}{l.kind !== 'stock' && ` · ${KIND_LABEL[l.kind]}`} · {owner ? `${s.workerName} · ` : ''}{s.customerName ?? 'Walk-in'} · {s.pay.toUpperCase()}{below && ' · below min'}</span>}
      right={<div><Money v={lineTotal(l)} className="font-semibold" />{owner && <div className={cx('text-xs', lineProfit(l) >= 0 ? 'text-ok' : 'text-bad')}><Money v={lineProfit(l)} /></div>}</div>} />
  )
}
