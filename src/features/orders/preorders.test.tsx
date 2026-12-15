import { afterEach, beforeAll, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { api } from '../../ports'
import { AppStateProvider } from '../../components/state'
import { PreorderList } from './preorders'

afterEach(cleanup)

const cardOf = async (item: string) => (await screen.findByText(item)).closest('.rounded-card') as HTMLElement
const typeIn = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } })

beforeAll(async () => {
  await api.auth.signIn('aman', 'x')
  const c = await api.customers.create({ name: 'Pre Buyer', phone: '9000000011', offersOk: false })
  await api.preorders.create({ customerId: c.id, item: 'Folder X', model: 'A55', total: 5000, advance: 1000 })
  await api.preorders.create({ customerId: c.id, item: 'Back glass Y', model: 'M14', total: 900, advance: 0 })
})

it('advance → bought → delivered at a bargained final price records that sale', async () => {
  render(<AppStateProvider><PreorderList /></AppStateProvider>)
  fireEvent.click(within(await cardOf('Folder X')).getByRole('button', { name: 'Mark bought' }))
  typeIn('Cost price (what the shop paid)', '3500')
  fireEvent.click(screen.getByRole('button', { name: 'Save · bought' }))

  fireEvent.click(await within(await cardOf('Folder X')).findByRole('button', { name: 'Delivered · ₹4,000' }))
  typeIn('Final price', '500')
  expect(screen.getByText("Can't be less than the advance ₹1,000")).toBeTruthy()
  typeIn('Final price', '4800')
  fireEvent.click(screen.getByRole('button', { name: 'Delivered · collect ₹3,800' }))
  expect(await screen.findByText('Delivered · collected ₹3,800')).toBeTruthy()
  expect(await screen.findByText(/^Delivered \(\d+\)$/)).toBeTruthy()

  const line = (await api.bills.myDay()).sales.flatMap((s) => s.lines).find((l) => l.name === 'Folder X (A55)')
  expect(line).toMatchObject({ kind: 'preorder', price: 4800, qty: 1 })
})

it('× deletes a pre-order and Undo brings it back', async () => {
  render(<AppStateProvider><PreorderList /></AppStateProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Delete pre-order Back glass Y' }))
  await waitFor(() => expect(screen.queryByText('Back glass Y')).toBeNull())
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(await screen.findByText('Back glass Y')).toBeTruthy()
})
