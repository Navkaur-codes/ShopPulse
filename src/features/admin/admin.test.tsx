import { afterEach, beforeEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { api } from '../../ports'
import { MOCK_CODE } from '../../ports/mock'
import { AppStateProvider } from '../../components/state'
import CategoriesPage from './CategoriesPage'
import ShopPage from './ShopPage'

beforeEach(async () => { await api.auth.signIn('owner', 'x'); await api.auth.verifyLogin(MOCK_CODE) })
afterEach(async () => { cleanup(); await api.auth.signOut() })

it('adds a category and hides it', async () => {
  render(<AppStateProvider><CategoriesPage /></AppStateProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Add category' }))
  fireEvent.change(screen.getByPlaceholderText('e.g. Smart watches'), { target: { value: 'Smart watches' } })
  fireEvent.click(screen.getAllByRole('button', { name: 'Add category' })[1])
  const row = await screen.findByText('Smart watches')
  fireEvent.click(row.closest('.border-b')!.querySelector('button')!)
  await waitFor(async () => expect((await api.catalog.categories()).find((c) => c.name === 'Smart watches')?.hidden).toBe(true))
})

it('shop settings refuse a bad supplier number and save a good one', async () => {
  render(<AppStateProvider><ShopPage /></AppStateProvider>)
  const phone = await screen.findByPlaceholderText('10-digit mobile')
  fireEvent.change(phone, { target: { value: '12345' } })
  expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.change(phone, { target: { value: '9876543210' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(async () => expect((await api.catalog.settings()).supplierPhone).toBe('9876543210'))
})
