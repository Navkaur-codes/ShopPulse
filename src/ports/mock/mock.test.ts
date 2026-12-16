import { beforeEach, describe, expect, it } from 'vitest'
import type { Ports } from '../../contracts'
import { createMockPorts, MOCK_CODE } from '.'

let clock = new Date(2026, 10, 23, 15, 0)
let api: Ports
const asWorker = () => api.auth.signIn('aman', 'x')
const asOwner = async () => { await api.auth.signIn('owner', 'x'); await api.auth.verifyLogin(MOCK_CODE) }

beforeEach(() => {
  clock = new Date(2026, 10, 23, 15, 0)
  api = createMockPorts({ now: () => clock })
})

describe('privacy', () => {
  it('worker item and repair data has no cost or minimum', async () => {
    await asWorker()
    const json = JSON.stringify([await api.catalog.items(), await api.catalog.repairs(), await api.bills.myDay()])
    expect(json).not.toMatch(/"cost"|"min"/)
  })
  it('owner-only calls are refused for a worker', async () => {
    await asWorker()
    const calls = [
      () => api.owner.period('2026-01-01', '2027-01-01'), () => api.customers.list(), () => api.customers.history('c1'),
      () => api.cost.reveal({ kind: 'item', id: 'i1' }, '1234'), () => api.workers.list(), () => api.audit.list(),
      () => api.stock.restock('i1', null, 5, null), () => api.reorders.done('r1', 5, null), () => api.repairs.save({ code: 'Z9', name: 'x', cost: 1 }),
    ]
    for (const c of calls) await expect(c()).rejects.toThrow('Only the owner')
  })
  it('owner data stays locked until the email code is entered', async () => {
    await api.auth.signIn('owner', 'x')
    await expect(api.owner.period('2026-01-01', '2027-01-01')).rejects.toThrow('email code')
    await expect(api.auth.verifyLogin('AAAAAAAAA')).rejects.toThrow('not right')
    await api.auth.verifyLogin('K7P-4QX-9MZ')
    await expect(api.owner.period('2026-01-01', '2027-01-01')).resolves.toBeTruthy()
  })
  it('wrong PINs are logged and lock after 5 tries', async () => {
    await asOwner()
    for (let i = 0; i < 4; i++) await expect(api.cost.reveal({ kind: 'repair', code: 'F1' }, '0000')).rejects.toThrow('Wrong PIN')
    await expect(api.cost.reveal({ kind: 'repair', code: 'F1' }, '0000')).rejects.toThrow('Locked')
    await expect(api.cost.reveal({ kind: 'repair', code: 'F1' }, '1234')).rejects.toThrow('Locked')
    clock = new Date(clock.getTime() + 5 * 60000 + 1)
    await expect(api.cost.reveal({ kind: 'repair', code: 'F1' }, '1234')).resolves.toEqual([{ code: null, cost: 950, min: null }])
    expect((await api.audit.list()).filter((a) => a.kind === 'pin' && a.bad).length).toBeGreaterThanOrEqual(5)
  })
})

describe('bill', () => {
  it('mixes stock, repair and on-spot; stock drops only for the stock line; owner sees the profit', async () => {
    await asWorker()
    const folder = (await api.catalog.items()).find((i) => i.codes.some((c) => c.code === 'OA' && (c.qty ?? 0) > 0))!
    const before = folder.codes.find((c) => c.code === 'OA')!.qty!
    const res = await api.bills.record({ customerId: null, pay: 'cash', lines: [
      { kind: 'stock', itemId: folder.id, code: 'OA', qty: 1, price: 1500 },
      { kind: 'repair', code: 'F1', qty: 1, price: 1500 },
      { kind: 'spot', name: 'Pixel cover', cost: 80, qty: 1, price: 200 },
    ] })
    expect(res).toMatchObject({ total: 3200, left: before - 1 })
    const after = (await api.catalog.items()).find((i) => i.id === folder.id)!
    expect(after.codes.find((c) => c.code === 'OA')!.qty).toBe(before - 1)
    await asOwner()
    const sale = (await api.owner.period('2026-11-23', '2026-11-24')).sales.find((s) => s.id === res.saleId)!
    expect(sale.lines.map((l) => [l.kind, l.price - l.cost])).toEqual([['stock', 1500 - 900], ['repair', 550], ['spot', 120]])
  })
  it('rejects bad input', async () => {
    await asWorker()
    const out = (await api.catalog.items()).find((i) => i.qty === 0 && !i.codes.length)!
    await expect(api.bills.record({ customerId: null, pay: 'cash', lines: [{ kind: 'stock', itemId: out.id, code: null, qty: 1, price: 100 }] })).rejects.toThrow('Only 0')
    await expect(api.bills.record({ customerId: null, pay: 'cash', lines: [{ kind: 'repair', code: 'F1', qty: -5, price: 100 }] })).rejects.toThrow('Qty')
    await expect(api.bills.record({ customerId: null, pay: 'cash', lines: [{ kind: 'repair', code: 'F1', qty: 1, price: -1 }] })).rejects.toThrow('Price')
    await expect(api.bills.record({ customerId: null, pay: 'udhar', lines: [{ kind: 'repair', code: 'F1', qty: 1, price: 100 }] })).rejects.toThrow('customer')
  })
  it('the worker can undo only within 10 minutes', async () => {
    await asWorker()
    const a = await api.bills.record({ customerId: null, pay: 'cash', lines: [{ kind: 'repair', code: 'F1', qty: 1, price: 1500 }] })
    await api.bills.void(a.saleId)
    const b = await api.bills.record({ customerId: null, pay: 'cash', lines: [{ kind: 'repair', code: 'F1', qty: 1, price: 1500 }] })
    clock = new Date(clock.getTime() + 11 * 60000)
    await expect(api.bills.void(b.saleId)).rejects.toThrow('Only the owner')
  })
})

describe('udhar and pre-orders', () => {
  it('₹1,000 → pay 600 → pay 400 → gone', async () => {
    await asWorker()
    await api.bills.record({ customerId: 'c2', pay: 'udhar', lines: [{ kind: 'spot', name: 'Neckband', cost: 500, qty: 1, price: 1000 }] })
    const u = (await api.udhar.list()).find((x) => x.customerId === 'c2' && x.amount === 1000)!
    await api.udhar.pay(u.id, 600, 'cash')
    await expect(api.udhar.pay(u.id, 500, 'cash')).rejects.toThrow('More than')
    await api.udhar.pay(u.id, 400, 'upi')
    expect((await api.udhar.list()).some((x) => x.id === u.id)).toBe(false)
  })
  it('an edit is kept in history and logged', async () => {
    await asWorker()
    const u = (await api.udhar.list())[0]
    await api.udhar.editAmount(u.id, 3900, 'Bargain')
    const after = (await api.udhar.list()).find((x) => x.id === u.id)!
    expect(after.edits[0]).toMatchObject({ old: 4000, new: 3900, reason: 'Bargain', by: 'Aman' })
  })
  it('delivery records a pre-order sale at the final price, never below the advance', async () => {
    await asWorker()
    const p = await api.preorders.create({ customerId: 'c1', item: 'Back panel', model: 'A55', total: 1500, advance: 500 })
    await expect(api.preorders.deliver(p.id, 1400, 'cash')).rejects.toThrow('bought')
    await api.preorders.markBought(p.id, 900)
    await expect(api.preorders.deliver(p.id, 400, 'cash')).rejects.toThrow('advance')
    await api.preorders.deliver(p.id, 1400, 'cash')
    await asOwner()
    const sale = (await api.owner.period('2026-11-23', '2026-11-24')).sales.find((s) => s.lines[0].kind === 'preorder' && s.lines[0].name.startsWith('Back panel'))!
    expect(sale).toMatchObject({ advance: 500, lines: [{ price: 1400, cost: 900 }] })
  })
})

describe('codes', () => {
  it('a repair code can\'t reuse a stock code', async () => {
    await asOwner()
    await expect(api.repairs.save({ code: 'OA', name: 'x', cost: 10 })).rejects.toThrow('already used')
  })
})

describe('undo (same user within 10 minutes, or the owner)', () => {
  const later = () => { clock = new Date(clock.getTime() + 11 * 60000) }

  it('mark bought and delivered can be undone; an old one needs the owner', async () => {
    await asWorker()
    const p = await api.preorders.create({ customerId: 'c1', item: 'Flip cover', model: 'A15', total: 600, advance: 100 })
    await api.preorders.markBought(p.id, 250)
    await api.preorders.undoBought(p.id)
    await api.preorders.markBought(p.id, 260)
    await api.preorders.deliver(p.id, 550, 'udhar')
    await api.preorders.undoDeliver(p.id)
    const back = (await api.preorders.list()).find((x) => x.id === p.id)!
    expect(back).toMatchObject({ status: 'bought', total: 600 })
    expect((await api.udhar.list()).some((u) => u.note === 'Pre-order · Flip cover')).toBe(false)
    later()
    await expect(api.preorders.undoBought(p.id)).rejects.toThrow('Only the owner')
    await asOwner()
    await api.preorders.undoBought(p.id)
  })
  it('a payment can be undone by the same worker, later only by the owner', async () => {
    await asWorker()
    const u = (await api.udhar.list())[0]
    const { paymentId } = await api.udhar.pay(u.id, 100, 'cash')
    await api.udhar.undoPayment(paymentId)
    const second = await api.udhar.pay(u.id, 100, 'upi')
    later()
    await expect(api.udhar.undoPayment(second.paymentId)).rejects.toThrow('Only the owner')
    await asOwner()
    await api.udhar.undoPayment(second.paymentId)
    expect((await api.udhar.list()).find((x) => x.id === u.id)!.payments.map((p) => p.id)).not.toContain(second.paymentId)
  })
  it('restock undo puts qty and cost back, and is refused once that stock is sold', async () => {
    await asOwner()
    const it = (await api.catalog.items()).find((i) => !i.codes.length && i.qty > 0)!
    const before = (await api.cost.reveal({ kind: 'item', id: it.id }, '1234'))[0].cost
    const { purchaseId } = await api.stock.restock(it.id, null, 3, before + 10)
    await api.stock.undoRestock(purchaseId)
    expect((await api.catalog.items()).find((i) => i.id === it.id)!.qty).toBe(it.qty)
    expect((await api.cost.reveal({ kind: 'item', id: it.id }, '1234'))[0].cost).toBe(before)
    await expect(api.stock.undoRestock(purchaseId)).rejects.toThrow('already undone')
    const again = await api.stock.restock(it.id, null, 2, null)
    await api.bills.record({ customerId: null, pay: 'cash', lines: [{ kind: 'stock', itemId: it.id, code: null, qty: it.qty + 2, price: 100 }] })
    await expect(api.stock.undoRestock(again.purchaseId)).rejects.toThrow('already sold')
  })
  it('editing a repair without a cost keeps the old cost', async () => {
    await asOwner()
    await api.repairs.save({ code: 'F1', name: 'Folder change (copy)', cost: null }, 'F1')
    expect(await api.cost.reveal({ kind: 'repair', code: 'F1' }, '1234')).toEqual([{ code: null, cost: 950, min: null }])
    await expect(api.repairs.save({ code: 'K9', name: 'Speaker', cost: null })).rejects.toThrow('cost')
  })
})
