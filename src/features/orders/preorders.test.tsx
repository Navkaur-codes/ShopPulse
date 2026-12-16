import { afterEach, beforeAll, expect, it } from 'vitest'
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { api } from '../../ports'
import { AppStateProvider } from '../../components/state'
import { PreorderList } from './preorders'

// Parallel runs can be slow; assert on what stays on screen or in the data, not on toasts that time out.
configure({ asyncUtilTimeout: 4000 })
afterEach(cleanup)

/** Finds the card again on each try: a card is replaced (not updated) when it moves between the open and delivered lists. */
const buttonIn = (item: string, name: string) => waitFor(() => within(screen.getByText(item).closest('.rounded-card') as HTMLElement).getByRole('button', { name }))
const typeIn = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } })
const clickUndo = async () => fireEvent.click((await screen.findAllByRole('button', { name: 'Undo' })).slice(-1)[0])
const deliveredLine = async () => (await api.bills.myDay()).sales.flatMap((s) => s.lines).find((l) => l.name === 'Folder X (A55)')

beforeAll(async () => {
  await api.auth.signIn('aman', 'x')
  const c = await api.customers.create({ name: 'Pre Buyer', phone: '9000000011', offersOk: false })
  await api.preorders.create({ customerId: c.id, item: 'Folder X', model: 'A55', total: 5000, advance: 1000 })
  await api.preorders.create({ customerId: c.id, item: 'Back glass Y', model: 'M14', total: 900, advance: 0 })
})

const markBought = async () => {
  fireEvent.click(await buttonIn('Folder X', 'Mark bought'))
  typeIn('Cost price (what the shop paid)', '3500')
  fireEvent.click(screen.getByRole('button', { name: 'Save · bought' }))
  return buttonIn('Folder X', 'Delivered · ₹4,000')
}

it('Mark bought can be undone', async () => {
  render(<AppStateProvider><PreorderList /></AppStateProvider>)
  await markBought()
  await clickUndo()
  await buttonIn('Folder X', 'Mark bought')
})

it('delivered at a bargained final price records that sale, and Undo takes it back', async () => {
  render(<AppStateProvider><PreorderList /></AppStateProvider>)
  fireEvent.click(await markBought())
  typeIn('Final price', '500')
  expect(screen.getByText("Can't be less than the advance ₹1,000")).toBeTruthy()
  typeIn('Final price', '4800')
  fireEvent.click(screen.getByRole('button', { name: 'Delivered · collect ₹3,800' }))
  await waitFor(async () => expect(await deliveredLine()).toMatchObject({ kind: 'preorder', price: 4800, qty: 1 }))
  expect(await screen.findByText(/^Delivered \(\d+\)$/)).toBeTruthy()

  await clickUndo()
  await buttonIn('Folder X', 'Delivered · ₹4,000')
  expect(await deliveredLine()).toBeUndefined()
})

it('× deletes a pre-order and Undo brings it back', async () => {
  render(<AppStateProvider><PreorderList /></AppStateProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Delete pre-order Back glass Y' }))
  await waitFor(() => expect(screen.queryByText('Back glass Y')).toBeNull())
  await clickUndo()
  expect(await screen.findByText('Back glass Y')).toBeTruthy()
})
