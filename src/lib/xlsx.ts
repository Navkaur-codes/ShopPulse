import { strFromU8, unzipSync } from 'fflate'

// Reads the first sheet of an .xlsx (a zip of XML files) into rows keyed by lower-case header: the shape parseImport takes.
// Only fflate's synchronous unzip: its async API starts blob: web workers, which the CSP (worker-src 'self') blocks.
export function readXlsx(data: Uint8Array): Record<string, string>[] {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(data, { filter: (f) => (f.name.startsWith('xl/') && f.name.endsWith('.xml')) || f.name === 'xl/_rels/workbook.xml.rels' })
  } catch {
    throw new Error('This is not an Excel (.xlsx) file. Save it as .xlsx or .csv and try again.')
  }
  const xml = (name: string) => (files[name] ? new DOMParser().parseFromString(strFromU8(files[name]), 'application/xml') : null)
  const all = (node: Document | Element | null | undefined, tag: string) => [...(node?.getElementsByTagNameNS('*', tag) ?? [])]

  // The first sheet in the workbook, through its relationship id (it isn't always sheet1.xml).
  const relId = all(xml('xl/workbook.xml'), 'sheet')[0]?.getAttribute('r:id')
  const target = all(xml('xl/_rels/workbook.xml.rels'), 'Relationship').find((r) => r.getAttribute('Id') === relId)?.getAttribute('Target')
  const sheet = xml(target ? `xl/${target.replace(/^\/?xl\//, '')}` : 'xl/worksheets/sheet1.xml')
  if (!sheet) throw new Error('No sheet found in this Excel file')

  const shared = all(xml('xl/sharedStrings.xml'), 'si').map((si) => all(si, 't').map((t) => t.textContent ?? '').join(''))
  const column = (ref: string) => [...ref.replace(/\d+$/, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1
  const value = (c: Element) => {
    const type = c.getAttribute('t'), v = all(c, 'v')[0]?.textContent ?? ''
    if (type === 's') return shared[Number(v)] ?? ''
    if (type === 'inlineStr') return all(c, 't').map((t) => t.textContent ?? '').join('')
    if (type === 'b') return v === '1' ? 'TRUE' : 'FALSE'
    return v
  }
  const rows = all(sheet, 'row').map((r) => {
    const cells: string[] = []
    all(r, 'c').forEach((c, i) => { cells[c.hasAttribute('r') ? column(c.getAttribute('r')!) : i] = value(c).trim() })
    return Array.from(cells, (v) => v ?? '')
  }).filter((cells) => cells.some(Boolean))

  const [header = [], ...body] = rows
  const keys = header.map((h) => h.toLowerCase())
  return body.map((cells) => Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? ''])))
}
