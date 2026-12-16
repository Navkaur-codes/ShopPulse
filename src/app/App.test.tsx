import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AppError } from '../contracts'
import { api } from '../ports'
import App from './App'

afterEach(async () => { cleanup(); await api.auth.signOut() })

const logIn = async (name: string) => {
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: name } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'any-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

it('a worker gets the worker tabs and is sent away from owner pages', async () => {
  window.history.pushState({}, '', '/o/analytics')
  await logIn('aman')
  expect(await screen.findAllByText('Bill')).toBeTruthy()
  expect(window.location.pathname).toBe('/w/stock')
  expect(screen.queryByText('Analytics')).toBeNull()
})

it('the owner must enter the email code before the owner tabs open', async () => {
  window.history.pushState({}, '', '/')
  await logIn('owner')
  expect(await screen.findByText('Check your email')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Code part 1'), { target: { value: 'K7P4QX9MZ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Verify and log in' }))
  expect(await screen.findAllByText('Analytics')).toBeTruthy()
  expect(window.location.pathname).toBe('/o/analytics')
})

it('if the code email fails, the owner still gets the code screen with a plain message', async () => {
  window.history.pushState({}, '', '/')
  const send = vi.spyOn(api.auth, 'sendCode').mockRejectedValueOnce(new AppError("Couldn't send the code. Try again in a minute."))
  await logIn('owner')
  expect(await screen.findByText('Check your email')).toBeTruthy()
  expect(screen.getByText("Couldn't send the code. Try again in a minute.")).toBeTruthy()
  send.mockRestore()
})
