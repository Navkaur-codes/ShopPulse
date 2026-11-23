import { useEffect, useState } from 'react'
import type { TooltipProps } from 'recharts'
import { PALETTE, PALETTE_DARK } from './icons'
import { rupee } from '../lib/format'

/** Tracks the `dark` class on <html> so charts can pick their dark-mode steps. */
export function useIsDark() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const o = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')))
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => o.disconnect()
  }, [])
  return dark
}

export function useChartTheme() {
  const dark = useIsDark()
  const pal = dark ? PALETTE_DARK : PALETTE
  return {
    dark,
    pal,
    sales: pal[0],
    profit: pal[2],
    grid: dark ? 'rgba(255,255,255,.06)' : '#eef0f3',
    axis: dark ? '#94a3b8' : '#64748b',
    cursor: dark ? 'rgba(255,255,255,.05)' : 'rgba(15,23,42,.04)',
    surface: dark ? '#0f172a' : '#ffffff',
  }
}

export const axisProps = (color: string) => ({
  tick: { fill: color, fontSize: 11 },
  axisLine: false,
  tickLine: false,
})

export function MoneyTooltip({ active, payload, label, labelFmt }: TooltipProps<number, string> & { labelFmt?: (l: string) => string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-xl dark:border-white/10 dark:bg-slate-900">
      {label !== undefined && <p className="mb-1 font-semibold">{labelFmt ? labelFmt(String(label)) : label}</p>}
      {payload.map((p) => (
        <p key={String(p.dataKey ?? p.name)} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color ?? (p.payload as { fill?: string })?.fill }} />
          <span className="text-slate-500 dark:text-slate-400">{p.name}</span>
          <span className="ml-auto pl-3 font-semibold tabular-nums">{rupee(Number(p.value))}</span>
        </p>
      ))}
    </div>
  )
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} /> {i.label}
        </span>
      ))}
    </div>
  )
}
