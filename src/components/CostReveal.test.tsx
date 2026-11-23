import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { api } from '../ports'
import { MOCK_CODE } from '../ports/mock'
import { AppStateProvider } from './state'
import { CostReveal } from './CostReveal'

afterEach(cleanup)

it('the cost is not in the page until the PIN is accepted', async () => {
  await api.auth.signIn('owner', 'x')
  await api.auth.verifyCode(MOCK_CODE, 'login')
  render(<AppStateProvider><CostReveal name="F1 · Folder change" target={{ kind: 'repair', code: 'F1' }} /></AppStateProvider>)
  expect(document.body.textContent).not.toMatch(/950/)

  fireEvent.click(screen.getByLabelText('Show cost of F1 · Folder change'))
  await screen.findByText('Cost PIN')
  for (const k of '1235') fireEvent.click(await screen.findByLabelText(k))
  expect(await screen.findByText(/Wrong PIN/)).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/950/)

  for (const k of '1234') fireEvent.click(screen.getByLabelText(k))
  expect(await screen.findByText(/Cost ₹950/)).toBeTruthy()
  await api.auth.signOut()
})
