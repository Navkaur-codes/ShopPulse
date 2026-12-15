import { useState } from 'react'
import type { Settings } from '../../contracts'
import { api, useData } from '../../ports'
import { errorText, useApp } from '../../components/state'
import { Btn, Card, Field, Label, Loading, Segmented, Sheet } from '../../components/ui'
import { EmailCodeField, PinInput, codeReady } from './fields'

type Mode = 'set' | 'change' | 'forgot'
const TITLE: Record<Mode, string> = { set: 'Set cost PIN', change: 'Change cost PIN', forgot: 'Forgot cost PIN' }

export default function PinPage() {
  const { toast } = useApp()
  const [mode, setMode] = useState<Mode | null>(null)
  const { data, error, reload } = useData(() => Promise.all([api.cost.pinLength(), api.catalog.settings()]))
  if (!data) return <Loading error={error} />
  const [len, settings] = data
  const setSeconds = async (v: string) => {
    const s: Settings = { ...settings, pinSeconds: Number(v) as Settings['pinSeconds'] }
    try { await api.shop.saveSettings(s); toast(`Cost shows for ${v} seconds`) } catch (e) { toast(errorText(e)) }
  }
  return (
    <div className="space-y-4">
      <Card className="p-4">
        {len ? (
          <>
            <div className="font-medium">Cost PIN is on</div>
            <Label>{len}-digit PIN · asked before any cost or minimum price shows · 5 wrong tries lock it for 5 minutes</Label>
            <div className="mt-3 grid grid-cols-2 gap-2"><Btn onClick={() => setMode('change')}>Change PIN</Btn><Btn variant="ghost" onClick={() => setMode('forgot')}>Forgot PIN</Btn></div>
          </>
        ) : (
          <>
            <div className="font-medium">No cost PIN yet</div>
            <Label>Set a 4–6 digit PIN. It is asked before any cost or minimum price shows.</Label>
            <Btn variant="primary" block className="mt-3" onClick={() => setMode('set')}>Set PIN</Btn>
          </>
        )}
      </Card>
      <Field label="Show the cost for">
        <Segmented value={String(settings.pinSeconds)} onChange={setSeconds} options={[{ value: '5', label: '5 s' }, { value: '10', label: '10 s' }, { value: '30', label: '30 s' }]} />
      </Field>
      {mode && <NewPinSheet mode={mode} onClose={() => setMode(null)} onSaved={reload} />}
    </div>
  )
}

function NewPinSheet({ mode, onClose, onSaved }: { mode: Mode; onClose: () => void; onSaved: () => void }) {
  const { toast } = useApp()
  const [current, setCurrent] = useState('')
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const save = async () => {
    if (pin.length < 4) return setErr('PIN must be 4–6 digits')
    if (pin !== again) return setErr('New PINs do not match')
    try {
      if (mode === 'set') await api.cost.setPin(pin, code)
      else if (mode === 'change') await api.cost.changePin(current, pin, code)
      else await api.cost.resetPin(current, pin, code)
      toast('Cost PIN saved')
      onSaved()
      onClose()
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <Sheet onClose={onClose} title={TITLE[mode]} footer={<Btn variant="primary" block disabled={(mode !== 'set' && !current) || !codeReady(code)} onClick={save}>Save new PIN</Btn>}>
      <div className="space-y-4">
        {mode === 'change' && <Field label="Current PIN"><PinInput value={current} onChange={setCurrent} /></Field>}
        {mode === 'forgot' && <Field label="Your login password"><input className="inp" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>}
        <Field label="New PIN (4–6 digits)"><PinInput value={pin} onChange={setPin} /></Field>
        <Field label="New PIN again" error={err}><PinInput value={again} onChange={setAgain} /></Field>
        <EmailCodeField purpose="pin" value={code} onChange={setCode} />
      </div>
    </Sheet>
  )
}
