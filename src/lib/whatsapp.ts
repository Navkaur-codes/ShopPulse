// Owned by Session C after Stage 0. wa.me links only: WhatsApp opens with the text filled in; the user taps Send.
import { phoneProblem } from './logic'

/** `null` when the number isn't a valid Indian mobile, so no link is built to a wrong chat. */
export const waLink = (phone: string, text: string) =>
  phoneProblem(phone) ? null : `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`

export const telLink = (phone: string) => (phoneProblem(phone) ? null : `tel:+91${phone}`)

/** Fills `{name}`-style placeholders; unknown ones are left as typed. */
export const fillTemplate = (tpl: string, values: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m)
