import { expect, it } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import { readXlsx } from './xlsx'

const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
const workbook = (target: string) => ({
  'xl/workbook.xml': strToU8(`<workbook ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Stock" sheetId="1" r:id="rId7"/></sheets></workbook>`),
  'xl/_rels/workbook.xml.rels': strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId7" Target="${target}"/></Relationships>`),
})

it('reads the first sheet into rows keyed by lower-case header', () => {
  const file = zipSync({
    ...workbook('worksheets/stock.xml'),
    'xl/sharedStrings.xml': strToU8(`<sst ${ns}><si><t>Name</t></si><si><t>Category</t></si><si><t>Qty</t></si><si><r><t>A35 </t></r><r><t>cover</t></r></si><si><t>Covers</t></si></sst>`),
    'xl/worksheets/stock.xml': strToU8(`<worksheet ${ns}><sheetData>
      <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="inlineStr"><is><t>Code</t></is></c></row>
      <row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2"><v>8</v></c></row>
      <row r="3"></row>
      <row r="4"><c r="A4" t="inlineStr"><is><t>Folder</t></is></c><c r="C4"><v>2</v></c><c r="D4" t="inlineStr"><is><t>OA</t></is></c></row>
    </sheetData></worksheet>`),
  })
  expect(readXlsx(file)).toEqual([
    { name: 'A35 cover', category: 'Covers', qty: '8', code: '' },
    { name: 'Folder', category: '', qty: '2', code: 'OA' },
  ])
})

it('refuses a file that is not an .xlsx', () => {
  expect(() => readXlsx(strToU8('name,qty\nA,1'))).toThrow('not an Excel')
})
