// Emails the owner a 9-character one-time code (login on a new device, cost PIN change, adding a worker).
// The code is made and stored (hashed) by the database; this function only delivers it through Gmail SMTP.
// Secrets (Supabase dashboard → Edge Functions → Secrets): GMAIL_SENDER, GMAIL_APP_PASSWORD, APP_ORIGINS.
import nodemailer from 'npm:nodemailer@6.10.1'
import { Refusal, rpc, serve } from '../_shared/http.ts'

const PURPOSE: Record<string, string> = { login: 'log in on a new device', pin: 'change your cost PIN', worker: 'add a worker' }

const mail = nodemailer.createTransport({
  host: 'smtp.gmail.com', port: 465, secure: true,
  auth: { user: Deno.env.get('GMAIL_SENDER'), pass: Deno.env.get('GMAIL_APP_PASSWORD') },
})

const mask = (email: string) => email.replace(/^(.)[^@]*(@.*)$/, '$1****$2')

serve(async (req, { user, sessionId, admin }, body) => {
  const purpose = String(body.purpose ?? '')
  if (!PURPOSE[purpose]) throw new Refusal('Unknown code purpose')
  const { code, email } = await rpc<{ code: string; email: string | null }>(admin, 'issue_login_code', { p_user: user.id, p_session: sessionId, p_purpose: purpose })
  if (!email) throw new Refusal('The owner email is not set up yet')
  const shown = `${code.slice(0, 3)}-${code.slice(3, 6)}-${code.slice(6)}`
  const when = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
  const device = (req.headers.get('User-Agent') ?? 'unknown device').slice(0, 120)
  await mail.sendMail({
    from: `ShelfLekha <${Deno.env.get('GMAIL_SENDER')}>`,
    to: email,
    subject: `ShelfLekha code: ${shown}`,
    text: [
      `Your ShelfLekha code to ${PURPOSE[purpose]}:`, '', `    ${shown}`, '',
      'It works once, for 10 minutes.', `Asked for at ${when} from: ${device}`, '',
      'Not you? Don\'t share this code. Open ShelfLekha → More → Devices → Log out all other devices, and change your password.',
    ].join('\n'),
  })
  return { sentTo: mask(email) }
})
