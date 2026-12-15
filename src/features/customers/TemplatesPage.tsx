import { useState } from 'react'
import type { Template } from '../../contracts'
import { api, useData } from '../../ports'
import { errorText, useApp } from '../../components/state'
import { Btn, Field, Label, Loading } from '../../components/ui'

export default function TemplatesPage() {
  const { data, error } = useData(() => api.catalog.templates())
  return data ? <TemplatesForm templates={data} /> : <Loading error={error} />
}

/** The draft is set once, so a live reload doesn't wipe what the owner is typing. */
function TemplatesForm({ templates }: { templates: Template[] }) {
  const { toast } = useApp()
  const [draft, setDraft] = useState(templates)
  const [err, setErr] = useState('')
  const save = async () => {
    try {
      await api.shop.saveTemplates(draft)
      toast('Templates saved')
    } catch (e) { setErr(errorText(e)) }
  }
  return (
    <div className="space-y-4">
      <Label>Placeholders: {'{name} {item} {balance} {shop} {items}'}</Label>
      {draft.map((t) => (
        <Field key={t.key} label={t.name}>
          <textarea className="inp min-h-28" value={t.body} onChange={(e) => { setDraft(draft.map((x) => (x.key === t.key ? { ...x, body: e.target.value } : x))); setErr('') }} />
        </Field>
      ))}
      {err && <div className="text-[13px] text-bad">{err}</div>}
      <Btn variant="primary" block onClick={save}>Save templates</Btn>
    </div>
  )
}
