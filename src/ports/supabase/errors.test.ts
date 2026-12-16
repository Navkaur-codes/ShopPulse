import { expect, it, vi } from 'vitest'
import { plainDbError } from '.'

it('shows our refusals as written and maps everything else to plain words', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(plainDbError({ code: 'P0001', message: 'Only 2 of OA left' })).toBe('Only 2 of OA left')
  expect(plainDbError({ code: '21000', message: 'UPDATE requires a WHERE clause' })).toBe('Something went wrong. Try again.')
  expect(plainDbError({ code: '42501', message: 'permission denied for function list_items' })).toBe('Please log in again.')
  expect(plainDbError({ code: 'PGRST301', message: 'JWT expired' })).toBe('Please log in again.')
  expect(plainDbError({ message: 'Failed to fetch' })).toBe('No internet. Check the connection and try again.')
})
