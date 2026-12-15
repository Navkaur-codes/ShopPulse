import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { api } from '../../ports'
import App from '../../app/App'
import { dayTotals } from './day'

afterEach(async () => { cleanup(); await api.auth.signOut() })

const signIn = () => api.auth.signIn('aman', 'x')
const open = async (path: string) => {
  await signIn()
  window.history.pushState({}, '', path)
  render(<App />)
}
const typeCode = async (code: string) => {
  fireEvent.change(await screen.findByPlaceholderText('OA'), { target: { value: code } })
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
}
const totalQty = async () => (await api.catalog.items()).reduce((a, i) => a + i.qty, 0)

it('OA shows its quality and F1 asks for the repair charge', async () => {
  await open('/w/bill')
  fireEvent.change(await screen.findByPlaceholderText('OA'), { target: { value: 'oa' } })
  expect(screen.getByText(/Folder – Quality A/)).toBeTruthy()
  await typeCode('F1')
  expect(screen.getByLabelText(/Repair charge/)).toBeTruthy()
})

it('a stock + repair + on-spot bill lowers stock only for the stock line', async () => {
  await signIn()
  const items = await api.catalog.items()
  const item = items.find((i) => i.codes.some((c) => (c.qty ?? i.qty) > 0))!
  const pc = item.codes.find((c) => (c.qty ?? item.qty) > 0)!
  const before = await totalQty()
  await open('/w/bill')

  await typeCode(pc.code)
  expect(await screen.findByText(new RegExp(`${pc.label} · \\d+ in stock`))).toBeTruthy()
  await typeCode('F1')
  fireEvent.change(screen.getByLabelText(/Repair charge/), { target: { value: '900' } })
  fireEvent.click(screen.getByRole('button', { name: 'On-spot' }))
  const sheet = within(await screen.findByRole('dialog'))
  fireEvent.change(sheet.getByLabelText('Item name'), { target: { value: 'Pixel 8a cover' } })
  fireEvent.change(sheet.getByLabelText(/Cost price/), { target: { value: '150' } })
  fireEvent.change(sheet.getByLabelText(/Selling price/), { target: { value: '300' } })
  fireEvent.click(sheet.getByRole('button', { name: 'Add to bill' }))
  expect(screen.getByText('Total · 3 lines')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Save bill' }))
  expect(await screen.findByText(/^Bill saved · ₹/)).toBeTruthy()
  expect(await totalQty()).toBe(before - 1)
  const mine = (await api.bills.myDay()).sales
  const kinds = mine[mine.length - 1].lines.map((l) => l.kind)
  expect(kinds).toEqual(['stock', 'repair', 'spot'])
})

it('udhar cannot be saved without a customer', async () => {
  await signIn()
  const bills = (await api.bills.myDay()).sales.length
  await open('/w/bill')
  await typeCode('F1')
  fireEvent.change(screen.getByLabelText(/Repair charge/), { target: { value: '900' } })
  fireEvent.click(screen.getByRole('tab', { name: 'Udhar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save bill' }))
  expect(screen.getByRole('alert').textContent).toBe('Pick a customer for udhar')
  expect((await api.bills.myDay()).sales.length).toBe(bills)
})

it('"cover a15" finds the A15 covers', async () => {
  await open('/w/stock')
  fireEvent.change(await screen.findByPlaceholderText(/Search phone model/), { target: { value: 'cover a15' } })
  expect(await screen.findByText('A15 flip cover')).toBeTruthy()
  expect(screen.queryByText('Note 13 flip cover')).toBeNull()
})

it('My Day lists my bills and adds an expense', async () => {
  await open('/w/day')
  expect(await screen.findByText('Pixel 8a cover')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Add expense' }))
  const sheet = within(await screen.findByRole('dialog'))
  fireEvent.change(sheet.getByLabelText('What for'), { target: { value: 'Courier' } })
  fireEvent.change(sheet.getByLabelText(/Amount/), { target: { value: '60' } })
  fireEvent.click(sheet.getByRole('button', { name: 'Save expense' }))
  expect(await screen.findByText('Courier')).toBeTruthy()
})

it('dayTotals splits the day by payment', () => {
  const sale = (pay: 'cash' | 'upi' | 'udhar', qty: number, price: number) => ({
    id: pay, ts: '', workerId: '', workerName: '', customerId: null, customerName: null, pay, advance: 0,
    lines: [{ kind: 'stock' as const, itemId: null, code: null, name: 'x', qty, price }],
  })
  expect(dayTotals([sale('cash', 2, 100), sale('upi', 1, 50), sale('udhar', 1, 30)]))
    .toEqual({ bills: 3, items: 4, sales: 280, cash: 200, upi: 50, udhar: 30 })
})
