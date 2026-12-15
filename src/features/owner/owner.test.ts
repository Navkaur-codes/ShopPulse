import { beforeAll, describe, expect, it } from 'vitest'
import type { Item, OwnerSale, PeriodData, Ports } from '../../contracts'
import { createMockPorts, MOCK_CODE } from '../../ports/mock'
import { dayKey, monthKey } from '../../lib/format'
import { lineTotal, periodOf, saleTotal, summarize } from '../../lib/logic'
import { groupSum, inCategory, linesOf, loadRange, udharFlow } from './analytics'
import { byDay, ledgerEntries } from './ledger'

const line = (o: Partial<OwnerSale['lines'][number]>): OwnerSale['lines'][number] =>
  ({ kind: 'stock', itemId: 'i1', code: null, name: 'Cover', qty: 1, price: 100, cost: 60, min: 80, ...o })
const sale = (o: Partial<OwnerSale>): OwnerSale =>
  ({ id: 's', ts: '2026-12-10T10:00:00', workerId: 'w', workerName: 'Aman', customerId: null, customerName: null, pay: 'cash', advance: 0, lines: [line({})], ...o })
const empty: PeriodData = { sales: [], expenses: [], udharPayments: [], advances: [] }

describe('loadRange', () => {
  it('loads the day before through the end of the day', () => {
    const r = loadRange('day', '2026-12-10', '', 0)
    expect(dayKey(r.from)).toBe('2026-12-09')
    expect(dayKey(r.to)).toBe('2026-12-11')
  })
  it('loads last month and this month, and two whole years', () => {
    const m = loadRange('month', '', '2026-01', 0)
    expect([monthKey(m.from), monthKey(m.to)]).toEqual(['2025-12', '2026-02'])
    const y = loadRange('year', '', '', 2026)
    expect([dayKey(y.from), dayKey(y.to)]).toEqual(['2025-01-01', '2027-01-01'])
  })
})

describe('analytics helpers', () => {
  const items = [{ id: 'i1', categoryId: 'c1' }, { id: 'i2', categoryId: 'c2' }] as Item[]
  const mixed = sale({ lines: [line({}), line({ itemId: 'i2', name: 'Charger' }), line({ kind: 'repair', itemId: null, code: 'F1', name: 'Screen' })] })

  it('a category filter keeps only that category’s stock lines and drops empty bills', () => {
    expect(inCategory([mixed], items, 'c1')[0].lines.map((l) => l.name)).toEqual(['Cover'])
    expect(inCategory([sale({ lines: [line({ itemId: 'i2' })] })], items, 'c1')).toEqual([])
    expect(inCategory([mixed], items, '')).toEqual([mixed])
  })
  it('groups sales by a key, biggest first', () => {
    expect(groupSum([mixed, sale({})], (l) => l.name)).toEqual([['Cover', 200], ['Charger', 100], ['Screen', 100]])
  })
  it('udhar given is the unpaid part; collected sums the payments', () => {
    const f = udharFlow([sale({ pay: 'udhar', advance: 30 }), sale({})], [{ ts: '', amount: 50, customerName: 'R', by: 'Aman' }])
    expect(f).toEqual({ given: 70, collected: 50 })
  })
})

describe('ledger', () => {
  it('labels bills by kind, shows only the balance of a delivered pre-order, and expenses as money out', () => {
    const d: PeriodData = {
      sales: [
        sale({ id: 'a', ts: '2026-12-10T11:00:00', lines: [line({ kind: 'repair', itemId: null })] }),
        sale({ id: 'b', ts: '2026-12-10T12:00:00', advance: 500, lines: [line({ kind: 'preorder', itemId: null, price: 2000 })] }),
        sale({ id: 'c', ts: '2026-12-10T13:00:00', pay: 'udhar', lines: [line({}), line({ kind: 'spot' })] }),
      ],
      expenses: [{ id: 'e', ts: '2026-12-10T14:00:00', label: 'Tea', amount: 40, by: 'Ravi' }],
      udharPayments: [{ ts: '2026-12-09T10:00:00', amount: 300, customerName: 'Raj', by: 'Aman' }],
      advances: [{ ts: '2026-12-09T11:00:00', amount: 500, item: 'Case', customerName: 'Raj' }],
    }
    const e = ledgerEntries(d)
    expect(e.map((x) => [x.kind, x.amt])).toEqual([
      ['Expense', -40], ['Bill · udhar', 200], ['Pre-order', 1500], ['Repair', 100], ['Advance', 500], ['Udhar paid', 300],
    ])
    expect(e[0].text).toBe('Tea · Ravi')
    expect(byDay(e).map((x) => [x.day, x.in, x.out])).toEqual([['2026-12-10', 1800, 40], ['2026-12-09', 800, 0]])
    expect(ledgerEntries(empty)).toEqual([])
  })
})

describe('with the mock data layer', () => {
  let api: Ports
  beforeAll(async () => {
    api = createMockPorts()
    await api.auth.signIn('owner', 'x')
    await api.auth.verifyLogin(MOCK_CODE)
  })

  it('a day’s totals equal the sum of the lines listed for that day', async () => {
    // The latest day with sales (the sample shop is closed on some days).
    const recent = await api.owner.period(new Date(Date.now() - 7 * 864e5).toISOString(), new Date(Date.now() + 864e5).toISOString())
    const day = dayKey(recent.sales.map((s) => s.ts).sort().reverse()[0])
    const r = loadRange('day', day, monthKey(day), 0)
    const p = periodOf('day', day, monthKey(day), 0)
    const cur = (await api.owner.period(r.from, r.to)).sales.filter((s) => p.inCur(s.ts))
    expect(cur.length).toBeGreaterThan(0)
    const listed = linesOf(cur)
    expect(summarize(cur).sales).toBe(listed.reduce((a, x) => a + lineTotal(x.l), 0))
    expect(cur.reduce((a, s) => a + saleTotal(s), 0)).toBe(summarize(cur).sales)
  })

  it('a year has 12 bars and a month has one bar per day, keyed to open it', () => {
    expect(periodOf('year', '', '', 2026).buckets).toHaveLength(12)
    const m = periodOf('month', '', '2026-02', 2026)
    expect(m.buckets).toHaveLength(28)
    expect(m.buckets[4].k).toBe('2026-02-05')
  })

  it('a worker is refused every owner call', async () => {
    const w = createMockPorts()
    await w.auth.signIn('aman', 'x')
    await expect(w.owner.period('2026-01-01', '2027-01-01')).rejects.toThrow()
    await expect(w.workers.list()).rejects.toThrow()
    await expect(w.audit.list()).rejects.toThrow()
    await expect(w.devices.list()).rejects.toThrow()
  })
})
