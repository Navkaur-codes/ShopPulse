import { useState } from 'react'
import type { Settings } from '../../contracts'
import { api, useData } from '../../ports'
import { phoneProblem } from '../../lib/logic'
import { errorText, useApp } from '../../components/state'
import { Btn, Field, Loading, NumInput } from '../../components/ui'

export default function ShopPage() {
  const settings = useData(() => api.catalog.settings())
  if (!settings.data) return <Loading error={settings.error} />
  return <ShopForm saved={settings.data} />
}

function ShopForm({ saved }: { saved: Settings }) {
  const { toast } = useApp()
  const [name, setName] = useState(saved.shopName)
  const [supplier, setSupplier] = useState(saved.supplierPhone)
  const [low, setLow] = useState(String(saved.defaultLowAt))
  const [err, setErr] = useState('')
  const phoneErr = supplier && phoneProblem(supplier)
  const save = async () => {
    setErr('')
    try {
      await api.shop.saveSettings({ ...saved, shopName: name.trim(), supplierPhone: supplier, defaultLowAt: Number(low) })
      toast('Shop settings saved')
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <div className="space-y-4">
      <Field label="Shop name" error={!name.trim() && 'Enter the shop name'}><input className="inp" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Supplier WhatsApp number" error={phoneErr}><NumInput value={supplier} onChange={(v) => setSupplier(v.slice(0, 10))} placeholder="10-digit mobile" /></Field>
      <Field label="Default low-stock alert for new items" error={err}><NumInput value={low} onChange={setLow} /></Field>
      <Btn variant="primary" block onClick={save} disabled={!name.trim() || !!phoneErr || low === ''}>Save</Btn>
    </div>
  )
}
