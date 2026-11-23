import { useEffect, useState } from 'react'
import { Delete, Info } from 'lucide-react'
import type { CostRow, CostTarget } from '../contracts'
import { api } from '../ports'
import { rupees } from '../lib/format'
import { errorText } from './state'
import { Sheet, cx } from './ui'

// Owner only. The cost is not in the page until the server accepts the PIN (`cost.reveal`), then it hides
// itself after the owner's chosen seconds, on tap, when this screen closes, or when the app goes to the background.
export function CostReveal({ name, target }: { name: string; target: CostTarget }) {
  const [askPin, setAskPin] = useState(false)
  const [rows, setRows] = useState<CostRow[] | null>(null)
  const [left, setLeft] = useState(0)

  useEffect(() => {
    if (!rows) return
    if (left <= 0) { setRows(null); return }
    const t = setTimeout(() => setLeft((v) => v - 1), 1000)
    return () => clearTimeout(t)
  }, [rows, left])
  useEffect(() => {
    const hideNow = () => document.visibilityState === 'hidden' && setRows(null)
    document.addEventListener('visibilitychange', hideNow)
    return () => document.removeEventListener('visibilitychange', hideNow)
  }, [])

  const show = async (r: CostRow[]) => {
    const s = await api.catalog.settings()
    setAskPin(false)
    setRows(r)
    setLeft(s.pinSeconds)
  }
  return (
    <>
      {rows ? (
        <button type="button" onClick={() => setRows(null)} className="w-full rounded-xl border border-accent bg-accentsoft px-3 py-2 text-left text-sm">
          {rows.map((c) => (
            <div key={c.code ?? 'cost'} className="flex justify-between gap-2 num">
              <span>{c.code && <b>{c.code} </b>}Cost {rupees(c.cost)}</span>{c.min != null && <span>Min {rupees(c.min)}</span>}
            </div>
          ))}
          <div className="mt-1 text-xs text-muted">Hides in {left}s · tap to hide now</div>
        </button>
      ) : (
        <span className="inline-flex items-center gap-1 text-sm text-muted">
          Cost <span className="num tracking-wider">₹ ••••</span>
          <button type="button" aria-label={`Show cost of ${name}`} onClick={() => setAskPin(true)} className="flex h-12 w-12 items-center justify-center rounded-xl text-accent active:bg-accentsoft"><Info size={20} /></button>
        </span>
      )}
      {askPin && <PinSheet name={name} target={target} onClose={() => setAskPin(false)} onOk={show} />}
    </>
  )
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

function PinSheet({ name, target, onClose, onOk }: { name: string; target: CostTarget; onClose: () => void; onOk: (rows: CostRow[]) => void }) {
  const [len, setLen] = useState(0)
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { api.cost.pinLength().then(setLen, (e) => setErr(errorText(e))) }, [])

  const press = async (k: string) => {
    if (busy || !len) return
    const next = k === 'del' ? pin.slice(0, -1) : pin + k
    if (next.length < len) { setPin(next); return }
    setBusy(true)
    try { onOk(await api.cost.reveal(target, next)) } catch (e) { setPin(''); setErr(errorText(e)) } finally { setBusy(false) }
  }
  return (
    <Sheet onClose={onClose} title="Cost PIN">
      <p className="text-center text-sm text-muted">Enter your cost PIN to see the cost of<br /><b className="text-ink">{name}</b></p>
      <div className="my-4 flex justify-center gap-3">
        {Array.from({ length: len }, (_, i) => <span key={i} className={cx('h-4 w-4 rounded-full border-2', i < pin.length ? 'border-accent bg-accent' : 'border-line')} />)}
      </div>
      <div className="min-h-5 text-center text-sm text-bad">{err}</div>
      <div className="mx-auto mt-2 grid max-w-xs grid-cols-3 gap-2">
        {KEYS.map((k, i) => k === '' ? <span key={i} /> : (
          <button key={i} type="button" aria-label={k === 'del' ? 'Delete' : k} onClick={() => press(k)} className="flex min-h-14 items-center justify-center rounded-xl border border-line bg-page text-xl font-semibold num active:bg-card">
            {k === 'del' ? <Delete size={22} /> : k}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
