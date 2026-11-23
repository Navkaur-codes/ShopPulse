import { expect, it } from 'vitest'
import { toCsv } from './csv'

it('neutralises cells that Excel would run as formulas', () => {
  expect(toCsv([['=HYPERLINK("x")', '+1', '@SUM(A1)', '-2', 'Folder "A"', 650, -40]]))
    .toBe(`"'=HYPERLINK(""x"")","'+1","'@SUM(A1)","'-2","Folder ""A""","650","-40"`)
})
