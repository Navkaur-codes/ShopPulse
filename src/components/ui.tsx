// The "Counter Calm" kit, ported from the approved click-through. Same look everywhere.
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronLeft, Minus, Plus, Search, X } from 'lucide-react'
import type { Category, Item } from '../contracts'
import { digits, pct, rupees, rupeesShort } from '../lib/format'
import { stockState } from '../lib/logic'
import { useApp } from './state'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** A ₹ amount; blurred while the owner's "Hide amounts" is on. */
export function Money({ v, short, className }: { v: number; short?: boolean; className?: string }) {
  const { hide } = useApp()
  return <span className={cx('num', hide && 'hide-amt', className)}>{short ? rupeesShort(v) : rupees(v)}</span>
}

// ---------- Buttons ----------
type Variant = 'primary' | 'secondary' | 'ghost' | 'soft' | 'danger'
const btnClass = (variant: Variant, size: 'md' | 'sm', block?: boolean) => cx(
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium select-none disabled:cursor-not-allowed disabled:opacity-50',
  size === 'md' ? 'min-h-12 px-4' : 'min-h-10 px-3 text-sm',
  block && 'w-full',
  variant === 'primary' && 'bg-accent text-onaccent',
  variant === 'secondary' && 'border border-line bg-card text-ink active:bg-page',
  variant === 'ghost' && 'text-ink active:bg-page',
  variant === 'soft' && 'bg-accentsoft text-accent',
  variant === 'danger' && 'border border-line bg-card text-bad active:bg-page',
)
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'md' | 'sm'; block?: boolean }
export function Btn({ variant = 'secondary', size = 'md', block, className, type = 'button', ...p }: BtnProps) {
  return <button type={type} {...p} className={cx(btnClass(variant, size, block), className)} />
}
/** wa.me / tel: links styled as buttons. A null `href` (bad number) shows a disabled button. */
export function LinkBtn({ href, children, variant = 'secondary', block, onClick }: { href: string | null; children: ReactNode; variant?: Variant; block?: boolean; onClick?: () => void }) {
  if (!href) return <Btn variant={variant} block={block} disabled>{children}</Btn>
  return <a href={href} target="_blank" rel="noreferrer" onClick={onClick} className={btnClass(variant, 'md', block)}>{children}</a>
}
export function IconBtn({ label, children, onClick, active }: { label: string; children: ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className={cx('inline-flex h-12 w-12 items-center justify-center rounded-xl', active ? 'bg-accentsoft text-accent' : 'text-ink active:bg-page')}>
      {children}
    </button>
  )
}

// ---------- Layout ----------
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-card border border-line bg-card', className)}>{children}</div>
}
export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2 flex min-h-10 items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}
export function Row({ title, sub, right, onClick, children, tone }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; children?: ReactNode; tone?: 'bad' }) {
  return (
    <div onClick={onClick} className={cx('border-b border-line px-4 py-3 last:border-b-0', onClick && 'cursor-pointer active:bg-page', tone === 'bad' && 'bg-badsoft')}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{title}</div>
          {sub && <div className="mt-0.5 truncate text-[13px] text-muted">{sub}</div>}
        </div>
        {right && <div className="shrink-0 text-right">{right}</div>}
      </div>
      {children}
    </div>
  )
}
export function Empty({ text }: { text: string }) {
  return <div className="rounded-card border border-dashed border-line px-4 py-8 text-center text-muted">{text}</div>
}
/** Loading and error states for data from `useData`. */
export function Loading({ error }: { error?: string }) {
  return error ? <div className="rounded-card border border-line bg-badsoft px-4 py-3 text-bad">{error}</div> : <div className="py-8 text-center text-muted">Loading…</div>
}
/** A page inside a tab (e.g. More → Workers) with a back button. */
export function SubPage({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div>
      <div className="-ml-2 mb-3 flex items-center gap-1"><IconBtn label="Back" onClick={onBack}><ChevronLeft size={22} /></IconBtn><h2 className="text-lg font-semibold">{title}</h2></div>
      {children}
    </div>
  )
}
export function Label({ children }: { children: ReactNode }) {
  return <div className="text-[13px] text-muted">{children}</div>
}

// ---------- Pills ----------
export type Tone = 'ok' | 'warn' | 'bad' | 'neutral' | 'accent'
export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx('inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold num',
      tone === 'ok' && 'bg-oksoft text-ok', tone === 'warn' && 'bg-warnsoft text-warn', tone === 'bad' && 'bg-badsoft text-bad',
      tone === 'accent' && 'bg-accentsoft text-accent', tone === 'neutral' && 'bg-page text-muted ring-1 ring-inset ring-line')}>
      {children}
    </span>
  )
}
export function QtyPill({ item }: { item: Item }) {
  const s = stockState(item)
  if (s === 'out') return <Pill tone="bad">Out</Pill>
  if (s === 'low') return <Pill tone="warn">Low {item.qty}</Pill>
  return <Pill tone="ok">In stock {item.qty}</Pill>
}

// ---------- Segmented & chips ----------
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl border border-line bg-page p-1" role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}
          className={cx('min-h-10 flex-1 rounded-lg border px-2 font-medium', o.value === value ? 'border-line bg-card text-ink' : 'border-transparent text-muted')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
export function Chip({ active, onClick, children }: { active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={cx('min-h-10 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium', active ? 'border-accent bg-accent text-onaccent' : 'border-line bg-card text-ink')}>
      {children}
    </button>
  )
}
export function ChipRow({ children }: { children: ReactNode }) {
  return <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">{children}</div>
}
/** `cat` '' = all categories. */
export function CategoryFilter({ cats, cat, onChange }: { cats: Category[]; cat: string; onChange: (cat: string) => void }) {
  return (
    <ChipRow>
      <Chip active={!cat} onClick={() => onChange('')}>All</Chip>
      {cats.filter((x) => !x.hidden).map((x) => <Chip key={x.id} active={cat === x.id} onClick={() => onChange(cat === x.id ? '' : x.id)}>{x.name}</Chip>)}
    </ChipRow>
  )
}

// ---------- Inputs ----------
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | false; children: ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 flex justify-between gap-2 text-[13px] font-medium text-muted"><span>{label}</span>{hint && <span>{hint}</span>}</div>
      {children}
      {error && <div className="mt-1 text-[13px] text-bad">{error}</div>}
    </label>
  )
}
/** Whole numbers with the phone's number keypad. */
export function NumInput({ value, onChange, placeholder, autoFocus, rupee }: { value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean; rupee?: boolean }) {
  const input = <input className={cx('inp num', rupee && 'pl-8')} inputMode="numeric" value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={(e) => onChange(digits(e.target.value))} />
  if (!rupee) return input
  return <div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">₹</span>{input}</div>
}
export const MoneyInput = (p: Omit<Parameters<typeof NumInput>[0], 'rupee'>) => <NumInput {...p} rupee />

export function SearchBox({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean }) {
  return (
    <div className="relative">
      <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
      <input className="inp pl-10 pr-11" type="search" value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute right-0.5 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center text-muted"><X size={18} /></button>}
    </div>
  )
}
export function Stepper({ value, onChange, max }: { value: number; onChange: (v: number) => void; max: number }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-line bg-card">
      <button type="button" aria-label="Less" className="flex h-12 w-12 items-center justify-center disabled:opacity-40" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus size={18} /></button>
      <span className="num w-8 text-center text-lg font-semibold">{value}</span>
      <button type="button" aria-label="More" className="flex h-12 w-12 items-center justify-center disabled:opacity-40" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={18} /></button>
    </div>
  )
}
export function Checkbox({ checked, onChange, label, children }: { checked: boolean; onChange: (v: boolean) => void; label: string; children?: ReactNode }) {
  return (
    <button type="button" aria-label={label} aria-pressed={checked} onClick={() => onChange(!checked)} className="flex min-h-12 min-w-12 items-center gap-3 text-left">
      <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border', checked ? 'border-accent bg-accent text-onaccent' : 'border-line bg-field')}>
        {checked && <Check size={16} />}
      </span>
      {children}
    </button>
  )
}

// ---------- Stat tile ----------
export function StatTile({ label, value, prev, money = true, sub, tone }: { label: string; value: number; prev?: number; money?: boolean; sub?: ReactNode; tone?: 'bad' }) {
  const ch = prev != null ? pct(value, prev) : null
  return (
    <Card className="p-3.5">
      <Label>{label}</Label>
      <div className={cx('mt-1 text-[28px] font-semibold leading-tight tracking-tight', tone === 'bad' && 'text-bad')}>
        {money ? <Money v={value} short={Math.abs(value) >= 100000} /> : <span className="num">{value}</span>}
      </div>
      <div className="mt-0.5 text-[13px] text-muted">
        {ch != null && <span className={cx('font-medium num', ch >= 0 ? 'text-ok' : 'text-bad')}>{ch >= 0 ? '▲' : '▼'} {Math.abs(ch)}% </span>}
        {sub}
      </div>
    </Card>
  )
}

// ---------- Sheet: bottom sheet on phone, centred dialog on desktop. Render it only while open. ----------
export function Sheet({ onClose, title, children, footer, onBack, wide }: { onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; onBack?: () => void; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className={cx('relative flex max-h-[92dvh] w-full flex-col rounded-t-[20px] border border-line bg-card md:rounded-[20px]', wide ? 'md:max-w-3xl' : 'md:max-w-lg')}>
        <div className="flex items-center gap-1 px-2 pt-2">
          {onBack ? <IconBtn label="Back" onClick={onBack}><ChevronLeft size={22} /></IconBtn> : <span className="w-2" />}
          <h3 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h3>
          <IconBtn label="Close" onClick={onClose}><X size={22} /></IconBtn>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-4">{children}</div>
        {footer && <div className="pb-safe border-t border-line px-4 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
