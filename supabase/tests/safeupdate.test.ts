// @vitest-environment node
// Supabase's API connections run pg-safeupdate: an UPDATE or DELETE without WHERE is rejected at run time.
// security.sql runs over a direct connection where it can't be loaded, so check the rule here, on the SQL the API calls.
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const missingWhere = (sql: string) =>
  [...sql.replace(/--[^\n]*/g, '').matchAll(/\b(?:update\s+(?:public|private)\.\w+\s+set|delete\s+from)\b[^;]*;/gi)]
    .map((m) => m[0].replace(/\s+/g, ' '))
    .filter((stmt) => !/\bwhere\b/i.test(stmt))
    .map((stmt) => stmt.slice(0, 90))

it.each(['functions.sql', 'policies.sql'])('every UPDATE / DELETE in %s has a WHERE', (file) => {
  expect(missingWhere(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'))).toEqual([])
})

it('catches a statement without WHERE', () => {
  expect(missingWhere('update public.settings set shop_name = 1; delete from public.x where id = 1;')).toEqual(['update public.settings set shop_name = 1;'])
})
