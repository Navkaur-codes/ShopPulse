import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { api } from '../../ports'
import { AppStateProvider } from '../../components/state'
import { UdharList } from './udhar'
import OwnerCustomersPage from './OwnerCustomersPage'

afterEach(cleanup)

const cardOf = async (name: string) => (await screen.findByText(name)).closest('.rounded-card') as HTMLElement
const typeIn = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } })

/** A customer who owes `amount` from an on-spot udhar bill. */
async function owing(name: string, phone: string, amount: number) {
  const c = await api.customers.create({ name, phone, offersOk: false })
  await api.bills.record({ lines: [{ kind: 'spot', name: 'Charger', cost: 100, qty: 1, price: amount }], customerId: c.id, pay: 'udhar' })
}

describe('worker udhar', () => {
  beforeAll(async () => {
    await api.auth.signIn('aman', 'x')
    await owing('Test Udhar', '9000000001', 1000)
    await owing('Edit Udhar', '9000000002', 5000)
  })

  it('₹1,000 → pay ₹600 → pay ₹400 → leaves the list', async () => {
    render(<AppStateProvider><UdharList /></AppStateProvider>)
    for (const [amt, toast] of [['600', 'Got ₹600 · ₹400 left'], ['400', 'Test Udhar cleared · udhar closed']]) {
      fireEvent.click(within(await cardOf('Test Udhar')).getByRole('button', { name: 'Take payment' }))
      typeIn('Amount received', amt)
      fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
      expect(await screen.findByText(toast)).toBeTruthy()
    }
    await waitFor(() => expect(screen.queryByText('Test Udhar')).toBeNull())
  })

  it('an edit from ₹5,000 to ₹4,900 shows in its history', async () => {
    render(<AppStateProvider><UdharList /></AppStateProvider>)
    fireEvent.click(within(await cardOf('Edit Udhar')).getByRole('button', { name: 'Edit amount' }))
    typeIn('New amount', '4900')
    fireEvent.click(screen.getByRole('button', { name: 'Save new amount' }))
    expect(await screen.findByText('Udhar changed ₹5,000 → ₹4,900')).toBeTruthy()
    fireEvent.click(await screen.findByText('Edit Udhar'))
    const history = within(screen.getByRole('dialog'))
    expect(history.getByText('₹5,000 → ₹4,900')).toBeTruthy()
    expect(history.getByText(/^Bargain · Aman/)).toBeTruthy()
  })
})

it('owner offer queue skips customers without "offers OK"', async () => {
  await api.auth.signIn('owner', 'x')
  await api.auth.verifyLogin('K7P-4QX-9MZ')
  const all = await api.customers.list()
  const ok = all.filter((c) => c.offersOk).length
  render(<AppStateProvider><OwnerCustomersPage /></AppStateProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Select all' }))
  fireEvent.click(screen.getByRole('button', { name: /Send offer/ }))
  expect(await screen.findByText(`${ok} will get it`)).toBeTruthy()
  expect(screen.getByText(`· ${all.length - ok} skipped (no “offers OK”)`)).toBeTruthy()
})
