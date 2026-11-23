import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X, type LucideIcon } from 'lucide-react'
import type { Product } from '../types'
import { stockStatus } from '../lib/db'
import { iconFor, tileFor } from './icons'

export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-brand-200/70 bg-white/70 px-3 py-1 text-[11px] font-bold uppercase tracking-[.12em] text-brand-700 backdrop-blur dark:border-brand-400/20 dark:bg-brand-500/10 dark:text-brand-200">
            <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-brand-500 to-fuchsia-500" /> {eyebrow}
          </p>
        )}
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="muted mt-1.5 max-w-xl text-sm sm:text-base">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

const tones = {
  brand: { tile: 'from-brand-500 to-violet-600 shadow-brand-500/40', glow: 'bg-brand-500' },
  cyan: { tile: 'from-cyan-400 to-sky-600 shadow-sky-500/40', glow: 'bg-cyan-400' },
  green: { tile: 'from-emerald-400 to-teal-600 shadow-emerald-500/40', glow: 'bg-emerald-400' },
  amber: { tile: 'from-amber-400 to-orange-500 shadow-orange-500/40', glow: 'bg-amber-400' },
  rose: { tile: 'from-rose-400 to-pink-600 shadow-rose-500/40', glow: 'bg-rose-400' },
  violet: { tile: 'from-violet-500 to-fuchsia-600 shadow-fuchsia-500/40', glow: 'bg-fuchsia-500' },
}
export type Tone = keyof typeof tones

export function StatCard({
  label, value, hint, icon: Icon, tone = 'brand',
}: { label: string; value: string; hint?: ReactNode; icon: LucideIcon; tone?: Tone }) {
  const t = tones[tone]
  return (
    <div className="card card-hover relative animate-fade-up overflow-hidden p-4 sm:p-5">
      <div className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-20 blur-2xl dark:opacity-30 ${t.glow}`} />
      <div className="relative flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[.08em] text-slate-500 dark:text-slate-400">{label}</p>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${t.tile}`}>
          <Icon size={19} strokeWidth={2.2} />
        </span>
      </div>
      <p className="relative mt-1 font-display text-2xl font-extrabold tracking-tight tabular-nums sm:text-[28px]">{value}</p>
      {hint && <p className="muted relative mt-1 text-xs font-medium">{hint}</p>}
    </div>
  )
}

export function Card({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card animate-fade-up p-4 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold tracking-tight">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/** Gradient icon tile coloured by category. */
export function CatTile({ category, size = 'md' }: { category: string; size?: 'sm' | 'md' | 'lg' }) {
  const I = iconFor(category)
  const s = size === 'sm' ? 'h-9 w-9 rounded-xl' : size === 'lg' ? 'h-14 w-14 rounded-2xl' : 'h-11 w-11 rounded-2xl'
  return (
    <span className={`grid shrink-0 place-items-center bg-gradient-to-br text-white shadow-lg ${s} ${tileFor(category)}`}>
      <I size={size === 'sm' ? 16 : size === 'lg' ? 24 : 19} strokeWidth={2.2} />
    </span>
  )
}

const badgeTones = {
  green: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300',
  amber: 'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300',
  rose: 'bg-rose-500/10 text-rose-700 ring-rose-500/25 dark:text-rose-300',
  blue: 'bg-sky-500/10 text-sky-700 ring-sky-500/25 dark:text-sky-300',
  violet: 'bg-violet-500/10 text-violet-700 ring-violet-500/25 dark:text-violet-300',
  slate: 'bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-300',
}
export type BadgeTone = keyof typeof badgeTones

export function Badge({ tone = 'slate', children, dot }: { tone?: BadgeTone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${badgeTones[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function StockBadge({ product }: { product: Product }) {
  const s = stockStatus(product)
  if (s === 'out') return <Badge tone="rose" dot>Out of stock</Badge>
  if (s === 'low') return <Badge tone="amber" dot>Low · {product.qty} left</Badge>
  return <Badge tone="green" dot>In stock · {product.qty}</Badge>
}

/** Thin bar showing how full the shelf is relative to the low-stock level. */
export function StockMeter({ product }: { product: Product }) {
  const s = stockStatus(product)
  const full = Math.max(product.lowAt * 4, 1)
  const pct = Math.min(100, Math.round((product.qty / full) * 100))
  const color = s === 'out' ? 'bg-rose-500' : s === 'low' ? 'bg-gradient-to-r from-amber-400 to-orange-500' : 'bg-gradient-to-r from-emerald-400 to-teal-500'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${s === 'out' ? 100 : Math.max(pct, 6)}%`, opacity: s === 'out' ? 0.35 : 1 }} />
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', k)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  // Rendered on <body> so page animations / blurred cards can't trap or offset it.
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-md" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[28px] border border-white/60 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0b0f22] sm:max-w-lg sm:rounded-[28px]">
        <div className="h-1 w-full bg-gradient-to-r from-brand-500 via-violet-500 to-fuchsia-500" />
        <div className="flex items-center justify-between px-6 py-4">
          <h3 className="text-xl font-extrabold tracking-tight">{title}</h3>
          <button onClick={onClose} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 pb-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5 pb-safe dark:border-white/5 dark:bg-white/[.02]">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/** Renders children directly on <body> (for floating buttons etc.). */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body)
}

export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <span className="relative mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-brand-500 to-fuchsia-500 text-white shadow-glow">
        <Icon size={28} />
      </span>
      <p className="font-display text-lg font-bold">{title}</p>
      {children && <div className="muted mt-1.5 max-w-sm text-sm">{children}</div>}
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-2xl border border-slate-200/70 bg-slate-100/80 p-1 dark:border-white/5 dark:bg-white/[.04]">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
            value === o.value
              ? 'bg-white text-brand-700 shadow-md shadow-slate-900/5 dark:bg-gradient-to-r dark:from-brand-600 dark:to-violet-600 dark:text-white'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  )
}
