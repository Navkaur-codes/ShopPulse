// Owned by Session C after Stage 0. wa.me links only: WhatsApp opens with the text filled in; the user taps Send.
import { phoneProblem } from './logic'

/** "+91 98765-43210" → "9876543210". Anything else stays as typed, so the check below refuses it. */
const tenDigits = (phone: string) => phone.replace(/[\s-]/g, '').replace(/^\+?91(?=\d{10}$)/, '')

/** `null` when the number isn't a valid Indian mobile, so no link is built to a wrong chat. */
export const waLink = (phone: string, text: string) => {
  const p = tenDigits(phone)
  return phoneProblem(p) ? null : `https://wa.me/91${p}?text=${encodeURIComponent(text)}`
}

export const telLink = (phone: string) => {
  const p = tenDigits(phone)
  return phoneProblem(p) ? null : `tel:+91${p}`
}

/** Fills `{name}`-style placeholders; unknown ones are left as typed. */
export const fillTemplate = (tpl: string, values: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m)

// vCard text values escape \ , ; and new lines.
const vcfText = (s: string) => s.replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\r?\n/g, '\\n')

/** Contacts file for the phone's address book (owner export). */
export const toVcf = (people: { name: string; phone: string }[]) =>
  people.map((c) => ['BEGIN:VCARD', 'VERSION:3.0', `FN:${vcfText(c.name)}`, `TEL;TYPE=CELL:+91${tenDigits(c.phone)}`, 'END:VCARD'].join('\r\n')).join('\r\n')
