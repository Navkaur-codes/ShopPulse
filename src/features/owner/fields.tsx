import { useState } from 'react'
import type { CodePurpose } from '../../contracts'
import { api } from '../../ports'
import { errorText } from '../../components/state'
import { Btn, Field } from '../../components/ui'
import { cleanCode } from '../../lib/format'

/** The 9-character email code, without dashes. */
export const codeReady = (code: string) => code.length === 9

/** "Send code" first, then the box for the code from the email. */
export function EmailCodeField({ purpose, value, onChange }: { purpose: CodePurpose; value: string; onChange: (v: string) => void }) {
  const [sentTo, setSentTo] = useState('')
  const [err, setErr] = useState('')
  const send = async () => {
    try { setSentTo((await api.auth.sendCode(purpose)).sentTo); setErr('') } catch (e) { setErr(errorText(e)) }
  }
  if (!sentTo) return <Field label="Email code" error={err}><Btn block onClick={send}>Send code to my email</Btn></Field>
  return (
    <Field label="Email code" hint={`sent to ${sentTo}`}>
      <input className="inp num tracking-widest" value={value} onChange={(e) => onChange(cleanCode(e.target.value).slice(0, 9))}
        placeholder="9 letters and digits" autoCapitalize="characters" autoComplete="one-time-code" spellCheck={false} />
    </Field>
  )
}

export function PinInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input className="inp num" type="password" inputMode="numeric" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} />
}
