import { expect, it } from 'vitest'
import type { Category } from '../../contracts'
import { parseImport } from '../../lib/logic'
import { csvRecords, parseCsv } from './importFile'

const cats: Category[] = [{ id: 'glass', name: 'Glass', hidden: false }, { id: 'repair', name: 'Repair parts', hidden: false }]

it('reads quoted cells, "" escapes, CRLF, a BOM and skips blank lines', () => {
  expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n1,\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['1', '']])
})

it('a 20-row CSV previews 19 good rows and flags the bad one by its line', () => {
  const head = 'Name,Category,Fits,Location,Qty,Price,Cost,Min,Code'
  const rows = Array.from({ length: 20 }, (_, i) => `Glass ${i + 1},Glass,Redmi Note 13,Rack G${i},${i === 6 ? 'ten' : 5},99,28,79,`)
  rows[3] = 'iPhone 14 folder,Repair parts,iPhone 14,Drawer 1,2,3600,2900,3400,ha'
  const { ok, problems } = parseImport(csvRecords([head, ...rows].join('\r\n')), cats)
  expect(ok).toHaveLength(19)
  expect(problems).toEqual([{ line: 8, reason: 'qty “ten” is not a whole number' }])
  expect(ok[3]).toMatchObject({ name: 'iPhone 14 folder', category: 'Repair parts', code: 'HA', cost: 2900, min: 3400 })
})
