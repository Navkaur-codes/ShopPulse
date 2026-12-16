import { useRef, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { api } from '../ports'
import { errorText, useApp } from '../components/state'
import { Btn, Field, IconBtn } from '../components/ui'

const MOCK = (import.meta.env.VITE_DATA_MODE ?? 'mock') === 'mock'

/** Name + password. An owner on a device that isn't verified yet goes on to the email code. */
export default function Login() {
  const { session, setSession, dark, toggleDark } = useApp()
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [sendErr, setSendErr] = useState('')

  const submit = async () => {
    setBusy(true); setErr('')
    try {
      const s = await api.auth.signIn(name, pw)
      // The owner is signed in even if the code can't be sent; the code screen shows why and offers a new code.
      if (s.role === 'owner' && !s.verified) await api.auth.sendCode('login').then((r) => setSentTo(r.sentTo), (e: unknown) => setSendErr(errorText(e)))
      setSession(s)
    } catch (e) { setErr(errorText(e)) } finally { setBusy(false) }
  }
  const needsCode = session?.role === 'owner' && !session.verified

  return (
    <div className="min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-8 pt-4">
        <div className="flex justify-end">
          <IconBtn label={dark ? 'Light mode' : 'Dark mode'} onClick={toggleDark}>{dark ? <Sun size={20} /> : <Moon size={20} />}</IconBtn>
        </div>
        {needsCode ? <CodeStep sentTo={sentTo} sendError={sendErr} /> : (
          <>
            <h1 className="mt-10 text-[28px] font-semibold tracking-tight">ShelfLekha</h1>
            <p className="mt-1 text-muted">Log in with your name and password.</p>
            <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
              <Field label="Name"><input className="inp" autoComplete="username" autoCapitalize="none" value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Password" error={err}><input className="inp" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
              <Btn variant="primary" block type="submit" disabled={busy || !name.trim() || !pw}>Log in</Btn>
            </form>
            {MOCK && <p className="mt-auto pt-10 text-center text-xs text-muted">Sample data (mock mode). Names: owner, aman, ravi · any password · email code K7P-4QX-9MZ · cost PIN 1234</p>}
          </>
        )}
      </div>
    </div>
  )
}

function CodeStep({ sentTo, sendError }: { sentTo: string; sendError: string }) {
  const { setSession, signOut, toast } = useApp()
  const [parts, setParts] = useState(['', '', ''])
  const [err, setErr] = useState(sendError)
  const [busy, setBusy] = useState(false)
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)]

  const setPart = (i: number, raw: string) => {
    const v = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (v.length > 3) { // the whole code was pasted into one box
      const all = v.slice(0, 9)
      setParts([all.slice(0, 3), all.slice(3, 6), all.slice(6, 9)])
      refs[Math.min(2, Math.floor(all.length / 3))].current?.focus()
      return
    }
    const next = [...parts]; next[i] = v; setParts(next); setErr('')
    if (v.length === 3 && i < 2) refs[i + 1].current?.focus()
  }
  const verify = async () => {
    const code = parts.join('')
    if (code.length < 9) return setErr('Enter all 9 characters')
    setBusy(true)
    try {
      await api.auth.verifyLogin(code)
      setSession(await api.auth.current())
    } catch (e) { setErr(errorText(e)) } finally { setBusy(false) }
  }
  const resend = async () => {
    try { await api.auth.sendCode('login'); toast('New code sent') } catch (e) { setErr(errorText(e)) }
  }
  return (
    <>
      <h1 className="mt-10 text-[28px] font-semibold tracking-tight">Check your email</h1>
      <p className="mt-1 text-muted">
        {sentTo ? <>We sent a 9-character code to <b className="text-ink">{sentTo}</b>.</> : 'Enter the 9-character code from your email.'} It works for 10 minutes.
      </p>
      <div className="mt-6 flex items-center justify-between gap-2">
        {parts.map((p, i) => (
          <div key={i} className="contents">
            {i > 0 && <span className="text-xl text-muted">–</span>}
            <input ref={refs[i]} autoFocus={i === 0} value={p} onChange={(e) => setPart(i, e.target.value)} aria-label={`Code part ${i + 1}`}
              onKeyDown={(e) => { if (e.key === 'Backspace' && !p && i > 0) refs[i - 1].current?.focus(); if (e.key === 'Enter') verify() }}
              autoCapitalize="characters" autoComplete="one-time-code" spellCheck={false}
              className="inp h-14 min-w-0 flex-1 text-center font-mono text-2xl font-semibold uppercase tracking-[0.3em]" />
          </div>
        ))}
      </div>
      <div className="mt-2 min-h-5 text-sm text-bad">{err}</div>
      <Btn variant="primary" block className="mt-3" disabled={busy} onClick={verify}>Verify and log in</Btn>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Btn variant="ghost" onClick={signOut}>Back</Btn>
        <Btn variant="ghost" onClick={resend}>Send a new code</Btn>
      </div>
      <p className="mt-6 text-[13px] text-muted">The code is asked once per new phone or computer. Owner-only data stays locked until it is verified.</p>
    </>
  )
}
