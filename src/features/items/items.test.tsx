import { afterEach, beforeEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { api } from '../../ports'
import { MOCK_CODE } from '../../ports/mock'
import { AppStateProvider } from '../../components/state'
import { AddItemSheet } from './AddItemSheet'

beforeEach(async () => { await api.auth.signIn('owner', 'x'); await api.auth.verifyLogin(MOCK_CODE) })
afterEach(async () => { cleanup(); await api.auth.signOut() })

const open = async (name: string) => {
  render(<AppStateProvider><AddItemSheet onClose={() => {}} /></AppStateProvider>)
  fireEvent.change(await screen.findByPlaceholderText(/Type-C to Type-C/), { target: { value: name } })
  fireEvent.change(screen.getByLabelText(/^Suggested price/), { target: { value: '199' } })
}
const names = async () => (await api.catalog.items()).map((i) => i.name)

it('creates a simple item', async () => {
  await open('Test cable 2m')
  fireEvent.change(screen.getByLabelText(/^Cost price/), { target: { value: '80' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save item' }))
  await waitFor(async () => expect(await names()).toContain('Test cable 2m'))
})

it('refuses a code already used by a repair, then creates the coded item', async () => {
  await open('Test folder')
  fireEvent.click(screen.getByRole('tab', { name: 'With codes' }))
  fireEvent.change(screen.getByPlaceholderText('QA'), { target: { value: 'f1' } })
  fireEvent.change(screen.getByLabelText(/^Cost₹$/), { target: { value: '120' } })
  expect(await screen.findByText('F1 is already used')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Save item' }))
  await new Promise((r) => setTimeout(r, 20))
  expect(await names()).not.toContain('Test folder')

  fireEvent.change(screen.getByPlaceholderText('QA'), { target: { value: 'ZQ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save item' }))
  await waitFor(async () => expect((await api.catalog.items()).find((i) => i.name === 'Test folder')?.codes.map((c) => c.code)).toEqual(['ZQ']))
})
