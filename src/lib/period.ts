import { addDays, dayKey, startOfDay } from './format'

export type Period = 'today' | 'yesterday' | 'week' | 'month' | 'lastmonth' | '3months' | 'custom'

export const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'week', label: '7 days' },
  { value: 'month', label: 'This month' },
  { value: 'lastmonth', label: 'Last month' },
  { value: '3months', label: '3 months' },
  { value: 'custom', label: 'Custom' },
]

/** Returns inclusive [from, to] day keys (YYYY-MM-DD). */
export function periodRange(p: Period, custom?: { from: string; to: string }): [string, string] {
  const t = startOfDay()
  switch (p) {
    case 'today': return [dayKey(t), dayKey(t)]
    case 'yesterday': { const y = addDays(t, -1); return [dayKey(y), dayKey(y)] }
    case 'week': return [dayKey(addDays(t, -6)), dayKey(t)]
    case 'month': return [dayKey(new Date(t.getFullYear(), t.getMonth(), 1)), dayKey(t)]
    case 'lastmonth': return [dayKey(new Date(t.getFullYear(), t.getMonth() - 1, 1)), dayKey(new Date(t.getFullYear(), t.getMonth(), 0))]
    case '3months': return [dayKey(new Date(t.getFullYear(), t.getMonth() - 2, 1)), dayKey(t)]
    case 'custom': return [custom?.from ?? dayKey(addDays(t, -30)), custom?.to ?? dayKey(t)]
  }
}

export const inRange = (iso: string, [from, to]: [string, string]) => {
  const k = dayKey(iso)
  return k >= from && k <= to
}
