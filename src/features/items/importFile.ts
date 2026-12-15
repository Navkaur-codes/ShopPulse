import { download, toCsv } from '../../lib/csv'

export const IMPORT_COLUMNS = ['name', 'category', 'fits', 'location', 'qty', 'price', 'cost', 'min', 'code'] as const

/** Splits CSV text (Excel's "Save as CSV") into rows of cells. Handles quotes, "" escapes, CRLF and a BOM. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

/** One record per data row, keyed by the lower-case header, ready for `parseImport`. */
export function csvRecords(text: string): Record<string, string>[] {
  const [head, ...rows] = parseCsv(text)
  if (!head) return []
  const keys = head.map((h) => h.trim().toLowerCase())
  return rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])))
}

export const downloadTemplate = () =>
  download('shelflekha-stock-template.csv', toCsv([[...IMPORT_COLUMNS], ['Note 13 9D glass', 'Glass', 'Redmi Note 13', 'Rack G2', 25, 99, 28, 79, '']]), 'text/csv')
