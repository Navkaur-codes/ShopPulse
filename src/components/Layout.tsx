import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, BookOpen, ClipboardList, Home, Moon, Package, Search, Settings, Smartphone, Sparkles, Sun } from 'lucide-react'
import { summarize, useDB } from '../lib/db'
import { dayKey, rupee } from '../lib/format'

const nav = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/stock', label: 'Find Stock', icon: Search },
  { to: '/ledger', label: 'Ledger', icon: BookOpen },
  { to: '/preorders', label: 'Pre-orders', icon: ClipboardList },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
]
const extra = [
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const s = localStorage.getItem('msm-theme')
      if (s) return s === 'dark'
    } catch { /* ignore */ }
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem('msm-theme', dark ? 'dark' : 'light') } catch { /* ignore */ }
  }, [dark])
  return [dark, () => setDark((d) => !d)] as const
}

export default function Layout() {
  const [dark, toggle] = useTheme()
  const { pathname } = useLocation()
  const db = useDB()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  const today = useMemo(() => summarize(db.ledger.filter((e) => dayKey(e.date) === dayKey(new Date()))), [db.ledger])
  const pending = db.preorders.filter((p) => p.status === 'advance' || p.status === 'bought').length

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition ${
      isActive
        ? 'bg-gradient-to-r from-brand-600 via-violet-600 to-fuchsia-600 text-white shadow-glow'
        : 'text-slate-400 hover:bg-white/5 hover:text-white'
    }`

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar — always dark for a premium feel */}
      <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 flex-col overflow-hidden bg-[#0a0d1f] p-5 text-white lg:flex">
        <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-fuchsia-600/20 blur-3xl" />
        <div className="relative"><Brand light /></div>

        <nav className="relative mt-8 space-y-1">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">Menu</p>
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={linkCls}>
              <n.icon size={18} /> {n.label}
              {n.to === '/preorders' && pending > 0 && (
                <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-amber-950">{pending}</span>
              )}
            </NavLink>
          ))}
          <p className="mb-2 mt-6 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">Shop</p>
          {extra.map((n) => (
            <NavLink key={n.to} to={n.to} className={linkCls}>
              <n.icon size={18} /> {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="relative mt-auto space-y-3">
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/10 to-white/[.02] p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.12em] text-slate-400"><Sparkles size={12} className="text-amber-300" /> Today so far</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{rupee(today.revenue)}</p>
            <p className="text-xs text-emerald-300">+{rupee(today.profit)} profit · {today.count} bills</p>
          </div>
          <button onClick={toggle} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white">
            {dark ? <Sun size={16} /> : <Moon size={16} />} {dark ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/60 bg-white/70 px-4 py-3 backdrop-blur-xl dark:border-white/5 dark:bg-[#060816]/70 lg:hidden">
          <Brand />
          <div className="flex items-center gap-1">
            {[
              { to: '/inventory', icon: Package, label: 'Inventory' },
              { to: '/settings', icon: Settings, label: 'Settings' },
            ].map((b) => (
              <NavLink key={b.to} to={b.to} aria-label={b.label} className={({ isActive }) => `rounded-xl p-2.5 transition ${isActive ? 'bg-brand-500/10 text-brand-600 dark:text-brand-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10'}`}>
                <b.icon size={20} />
              </NavLink>
            ))}
            <button onClick={toggle} className="rounded-xl p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10" aria-label="Toggle theme">
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile floating bottom nav */}
      <nav className="fixed inset-x-3 bottom-3 z-40 pb-safe lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 rounded-[26px] border border-white/70 bg-white/85 p-1.5 shadow-2xl shadow-brand-900/20 backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1129]/90">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[10px] font-bold transition ${
                  isActive ? 'bg-gradient-to-br from-brand-600 via-violet-600 to-fuchsia-600 text-white shadow-glow' : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <n.icon size={20} />
              {n.label.replace('Find ', '')}
              {n.to === '/preorders' && pending > 0 && (
                <span className="absolute right-3 top-1 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-white dark:ring-[#0d1129]" />
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

function Brand({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 via-violet-500 to-fuchsia-500 text-white shadow-glow">
        <Smartphone size={19} strokeWidth={2.4} />
        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400 dark:border-[#060816]" />
      </span>
      <div className="leading-tight">
        <p className={`font-display text-base font-extrabold tracking-tight ${light ? 'text-white' : ''}`}>Mobile Point</p>
        <p className={`text-[11px] font-semibold ${light ? 'text-slate-400' : 'muted'}`}>Shop Manager</p>
      </div>
    </div>
  )
}
