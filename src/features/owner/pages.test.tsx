import { useEffect, type ReactNode } from 'react'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { api } from '../../ports'
import { MOCK_CODE } from '../../ports/mock'
import { AppStateProvider, useApp } from '../../components/state'
import AnalyticsPage from './AnalyticsPage'
import LedgerPage from './LedgerPage'
import WorkersPage from './WorkersPage'

// jsdom has no ResizeObserver; the chart's ResponsiveContainer needs one.
beforeAll(() => { vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }) })
beforeEach(async () => { await api.auth.signIn('owner', 'x'); await api.auth.verifyLogin(MOCK_CODE) })
afterEach(async () => { cleanup(); await api.auth.signOut() })

function HideAmounts({ children }: { children: ReactNode }) {
  const { hide, toggleHide } = useApp()
  useEffect(() => { if (!hide) toggleHide() }, [hide, toggleHide])
  return <>{children}</>
}
const withHide = (page: ReactNode) => render(<AppStateProvider><HideAmounts>{page}</HideAmounts></AppStateProvider>)

/** Every text node with a ₹ sits inside a blurred element. */
const everyRupeeHidden = () => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let n = 0
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent?.includes('₹')) continue
    n++
    if (!t.parentElement?.closest('.hide-amt')) return `not hidden: ${t.textContent}`
  }
  return n
}

it('Analytics: Hide amounts blurs every ₹ on Day, Month and Year', async () => {
  withHide(<AnalyticsPage />)
  await screen.findByText(/Everything sold/)
  expect(everyRupeeHidden()).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('tab', { name: 'Month' }))
  await screen.findByText('Sales per day · tap a bar')
  expect(everyRupeeHidden()).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('tab', { name: 'Year' }))
  await screen.findByText('Sales per month · tap a bar')
  expect(everyRupeeHidden()).toBeGreaterThan(0)
})

it('Ledger and Workers: Hide amounts blurs every ₹', async () => {
  withHide(<LedgerPage />)
  await screen.findAllByText('Expense')
  expect(everyRupeeHidden()).toBeGreaterThan(0)
  cleanup()
  withHide(<WorkersPage />)
  fireEvent.click(await screen.findByText('Aman'))
  await screen.findByText('Reset password')
  await screen.findByText(/below minimum/)
  expect(everyRupeeHidden()).toBeGreaterThan(0)
})
