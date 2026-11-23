import { describe, expect, it } from 'vitest'
import type { Item, OwnerSale } from '../contracts'
import { billKind, byKind, codeTaken, findCode, parseImport, phoneProblem, repairsByCode, searchItems, stockState, summarize, udharBalance } from './logic'
import { rupees, rupeesShort } from './format'

const item = (p: Partial<Item>): Item => ({ id: 'i1', name: 'A15 silicone cover', categoryId: 'covers', fits: ['Samsung A15'], location: 'Box C1', qty: 5, lowAt: 3, price: 249, codes: [], ...p })
const cats = [{ id: 'covers', name: 'Covers', hidden: false }, { id: 'glass', name: 'Glass', hidden: false }]

describe('stock', () => {
  it('in / low / out', () => {
    expect(stockState(item({ qty: 0 }))).toBe('out')
    expect(stockState(item({ qty: 3 }))).toBe('low')
    expect(stockState(item({ qty: 4 }))).toBe('in')
  })
  it('finds "cover a15" by every word', () => {
    const list = [item({}), item({ id: 'i2', name: 'A15 9D glass', categoryId: 'glass' }), item({ id: 'i3', name: 'Note 13 cover', fits: ['Redmi Note 13'] })]
    expect(searchItems(list, cats, 'cover a15').map((i) => i.id)).toEqual(['i1'])
    expect(searchItems(list, cats, 'NOTE 13').map((i) => i.id)).toEqual(['i3'])
  })
})

describe('codes', () => {
  const coded = item({ id: 'f', name: 'Folder', codes: [{ code: 'OA', label: 'Quality A', price: 700, qty: 2 }] })
  const repairs = [{ code: 'F1', name: 'Folder change' }]
  it('one box finds stock and repair codes', () => {
    expect(findCode([coded], repairs, 'OA')).toMatchObject({ kind: 'stock', item: { id: 'f' } })
    expect(findCode([coded], repairs, 'F1')).toMatchObject({ kind: 'repair', repair: { code: 'F1' } })
    expect(findCode([coded], repairs, 'ZZ')).toBeUndefined()
  })
  it('a code is unique across stock and repairs', () => {
    expect(codeTaken([coded], repairs, 'OA')).toBe(true)
    expect(codeTaken([coded], repairs, 'F1')).toBe(true)
    expect(codeTaken([coded], repairs, 'F1', 'F1')).toBe(false)
    expect(codeTaken([coded], repairs, 'OB')).toBe(false)
  })
})

describe('owner totals', () => {
  const sale = (id: string, pay: OwnerSale['pay'], lines: OwnerSale['lines']): OwnerSale =>
    ({ id, ts: '2026-11-23T10:00:00.000Z', workerId: 'w', workerName: 'Aman', customerId: null, customerName: null, pay, advance: 0, lines })
  const list = [
    sale('s1', 'cash', [
      { kind: 'stock', itemId: 'f', code: 'OA', name: 'Folder', qty: 1, price: 650, cost: 500, min: 600 },
      { kind: 'repair', itemId: null, code: 'F1', name: 'Folder change', qty: 1, price: 1500, cost: 950, min: 0 },
      { kind: 'spot', itemId: null, code: null, name: 'Pixel cover', qty: 1, price: 200, cost: 80, min: 0 },
    ]),
    sale('s2', 'udhar', [{ kind: 'repair', itemId: null, code: 'F1', name: 'Folder change', qty: 2, price: 1400, cost: 950, min: 0 }]),
  ]
  it('totals equal the sum of the lines', () => {
    expect(summarize(list)).toEqual({ sales: 5150, profit: 1720, bills: 2, items: 5, cash: 2350, upi: 0, udhar: 2800 })
  })
  it('splits by kind and repair code', () => {
    const k = byKind(list)
    expect(k.stock).toEqual({ sales: 650, profit: 150 })
    expect(k.repair).toEqual({ sales: 4300, profit: 1450 })
    expect(k.spot).toEqual({ sales: 200, profit: 120 })
    expect(repairsByCode(list)).toEqual([{ code: 'F1', name: 'Folder change', count: 3, sales: 4300, profit: 1450 }])
  })
  it('labels a mixed bill "Bill"', () => {
    expect(billKind(list[0])).toBe('Bill')
    expect(billKind(list[1])).toBe('Repair')
  })
})

describe('udhar and phones', () => {
  it('balance = amount − payments', () => {
    expect(udharBalance({ amount: 1000, payments: [{ amount: 600, method: 'cash', by: 'A', ts: '' }] })).toBe(400)
  })
  it('checks Indian mobile numbers', () => {
    expect(phoneProblem('9876543210')).toBe('')
    expect(phoneProblem('98765')).not.toBe('')
    expect(phoneProblem('1234567890')).not.toBe('')
  })
})

describe('import preview', () => {
  it('keeps good rows and flags bad ones with their line', () => {
    const { ok, problems } = parseImport([
      { name: 'A35 cover', category: 'Covers', qty: '8', price: '249', cost: '75', min: '199' },
      { name: 'Neckband', category: 'Covers', qty: 'ten', price: '899', cost: '450' },
      { name: 'Watch strap', category: 'Watches', qty: '1', price: '99', cost: '20' },
    ], cats)
    expect(ok).toHaveLength(1)
    expect(ok[0]).toMatchObject({ name: 'A35 cover', qty: 8, min: 199, code: '' })
    expect(problems).toEqual([{ line: 3, reason: 'qty “ten” is not a whole number' }, { line: 4, reason: 'category “Watches” doesn\'t exist' }])
  })
})

describe('format', () => {
  it('uses Indian grouping', () => {
    expect(rupees(125000)).toBe('₹1,25,000')
    expect(rupees(-40)).toBe('−₹40')
    expect(rupeesShort(320000)).toBe('₹3.20L')
  })
})
