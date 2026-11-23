import { Eye, EyeOff, Moon, Sun } from 'lucide-react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import { api, useData } from '../ports'
import { useApp, useSession } from '../components/state'
import { IconBtn, SubPage, cx } from '../components/ui'
import { OWNER_TABS, WORKER_TABS } from './routes'
import { MORE_PAGES } from './morePages'

// The role guard: a worker only gets /w/* and the owner only /o/*. The server refuses owner data to workers anyway.
export default function Shell() {
  const session = useSession()
  const { hide, toggleHide, dark, toggleDark } = useApp()
  const { pathname } = useLocation()
  const settings = useData(() => api.catalog.settings())
  const owner = session.role === 'owner'
  const tabs = owner ? OWNER_TABS : WORKER_TABS
  const title = (tabs.find((t) => pathname.startsWith(t.path)) ?? tabs[0]).title

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-card p-3 md:flex">
        <div className="px-3 py-3">
          <div className="font-semibold">{settings.data?.shopName ?? 'ShelfLekha'}</div>
          <div className="text-[13px] text-muted">{owner ? 'Owner' : `Worker · ${session.name}`}</div>
        </div>
        <nav className="mt-2 flex flex-col gap-1">
          {tabs.map((t) => (
            <NavLink key={t.path} to={t.path} className={({ isActive }) => cx('flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium', isActive ? 'bg-accentsoft text-accent' : 'text-ink active:bg-page')}>
              <t.icon size={20} strokeWidth={1.75} />{t.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-line bg-page">
          <div className="mx-auto flex h-14 max-w-3xl items-center gap-1 px-4">
            <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">{title}</h1>
            {owner && (
              <IconBtn label={hide ? 'Show amounts' : 'Hide amounts'} onClick={toggleHide} active={hide}>
                {hide ? <EyeOff size={20} /> : <Eye size={20} />}
              </IconBtn>
            )}
            <IconBtn label={dark ? 'Light mode' : 'Dark mode'} onClick={toggleDark}>{dark ? <Sun size={20} /> : <Moon size={20} />}</IconBtn>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 pb-28 pt-3 md:pb-10">
          <Routes>
            {tabs.map((t) => <Route key={t.path} path={t.path} element={t.page} />)}
            {owner && <Route path="/o/more/:slug" element={<MorePage />} />}
            <Route path="*" element={<Navigate to={tabs[0].path} replace />} />
          </Routes>
        </main>
      </div>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card md:hidden">
        <div className="mx-auto flex max-w-lg">
          {tabs.map((t) => (
            <NavLink key={t.path} to={t.path}
              className={({ isActive }) => cx('flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-accent' : 'text-muted')}>
              {({ isActive }) => <><t.icon size={22} strokeWidth={isActive ? 2.25 : 1.75} />{t.label}</>}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

function MorePage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const p = MORE_PAGES.find((x) => x.slug === slug)
  if (!p) return <Navigate to="/o/more" replace />
  return <SubPage title={p.label} onBack={() => navigate('/o/more')}>{p.page}</SubPage>
}
