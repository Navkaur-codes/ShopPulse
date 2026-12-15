import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import type { Settings, Template, TemplateKey } from '../../contracts'
import { api, useData } from '../../ports'
import { fillTemplate, waLink } from '../../lib/whatsapp'
import { Field, LinkBtn, Loading, Sheet } from '../../components/ui'

interface Props { title: string; customerId: string; phone: string; template: TemplateKey; values: Record<string, string>; onClose: () => void }

/** Editable WhatsApp message from a template; opens wa.me and the user taps Send there. */
export function MessageSheet(p: Props) {
  const templates = useData(() => api.catalog.templates())
  const settings = useData(() => api.catalog.settings())
  if (!templates.data || !settings.data) return <Sheet onClose={p.onClose} title={p.title}><Loading error={templates.error ?? settings.error} /></Sheet>
  return <MessageForm {...p} templates={templates.data} settings={settings.data} />
}

function MessageForm({ title, customerId, phone, template, values, onClose, templates, settings }: Props & { templates: Template[]; settings: Settings }) {
  const body = templates.find((t) => t.key === template)?.body ?? ''
  const [text, setText] = useState(() => fillTemplate(body, { shop: settings.shopName, ...values }))
  const open = () => {
    api.messages.log(customerId, template).catch(() => undefined) // a missed log must not block the message
    onClose()
  }
  return (
    <Sheet onClose={onClose} title={title} footer={<LinkBtn variant="primary" block href={waLink(phone, text)} onClick={open}><MessageCircle size={18} />Open WhatsApp</LinkBtn>}>
      <Field label={`Message to +91 ${phone}`}><textarea className="inp min-h-36" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <p className="mt-2 text-[13px] text-muted">WhatsApp opens with this message filled in. You tap Send there.</p>
    </Sheet>
  )
}

export const firstName = (name: string) => name.split(' ')[0]
/** "4,000" for templates that already write the ₹. */
export const amountText = (n: number) => n.toLocaleString('en-IN')
