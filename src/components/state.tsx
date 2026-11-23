import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Session } from '../contracts'
import { api } from '../ports'

interface ToastMsg { id: number; text: string; undo?: () => void }

interface AppState {
  /** undefined while the saved login is being checked. */
  session: Session | null | undefined
  setSession: (s: Session | null) => void
  signOut: () => Promise<void>
  dark: boolean
  toggleDark: () => void
  /** Owner's "Hide amounts" eye: blurs every ₹ on screen. */
  hide: boolean
  toggleHide: () => void
  toast: (text: string, undo?: () => void) => void
}

const Ctx = createContext<AppState | null>(null)
const DARK_KEY = 'shelflekha-dark'

// Only the dark-mode choice is kept in localStorage; shop data never is (CLAUDE.md T5).
const savedDark = () => {
  try { const v = localStorage.getItem(DARK_KEY); if (v != null) return v === '1' } catch { /* storage blocked */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null | undefined>(undefined)
  const [dark, setDark] = useState(savedDark)
  const [hide, setHide] = useState(false)
  const [toasts, setToasts] = useState<ToastMsg[]>([])
  const tid = useRef(0)

  useEffect(() => { api.auth.current().then(setSessionState, () => setSessionState(null)) }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem(DARK_KEY, dark ? '1' : '0') } catch { /* storage blocked */ }
  }, [dark])

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback((text: string, undo?: () => void) => {
    const id = ++tid.current
    setToasts((t) => [...t.slice(-1), { id, text, undo }])
    setTimeout(() => dismiss(id), undo ? 5000 : 2800)
  }, [dismiss])

  const value = useMemo<AppState>(() => ({
    session, dark, hide, toast,
    setSession: (s) => { setSessionState(s); setHide(false) },
    signOut: async () => { await api.auth.signOut(); setSessionState(null) },
    toggleDark: () => setDark((v) => !v),
    toggleHide: () => setHide((v) => !v),
  }), [session, dark, hide, toast])

  return (
    <Ctx.Provider value={value}>
      {children}
      {toasts.length > 0 && createPortal(
        <div className="pointer-events-none fixed inset-x-0 bottom-[76px] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6">
          {toasts.map((t) => (
            <div key={t.id} role="status" className="pointer-events-auto flex min-h-12 w-full max-w-md items-center gap-3 rounded-xl bg-ink px-4 text-page">
              <span className="flex-1 py-2">{t.text}</span>
              {t.undo && <button className="min-h-10 px-2 font-semibold underline underline-offset-2" onClick={() => { t.undo!(); dismiss(t.id) }}>Undo</button>}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  )
}

export function useApp() {
  const s = useContext(Ctx)
  if (!s) throw new Error('AppStateProvider missing')
  return s
}

/** The signed-in user; only for screens behind the login. */
export function useSession() {
  const { session } = useApp()
  if (!session) throw new Error('Not signed in')
  return session
}

/** The message of an error thrown by a port, for showing on screen. */
export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')
