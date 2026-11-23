// Owner only: create a worker login, or set a new password for one. Needs the service key, so it runs here, never in the app.
// The owner checks happen in the database (prepare_worker / worker_password_reset run as the caller).
import { Refusal, rpc, serve } from '../_shared/http.ts'

const loginEmail = (username: string) => `${username}@shelflekha.invalid`
const checkPassword = (p: unknown) => {
  if (typeof p !== 'string' || p.length < 10) throw new Refusal('Password must be at least 10 characters')
  return p
}

serve(async (_req, { user, db, admin }, body) => {
  if (body.action === 'create') {
    const password = checkPassword(body.password)
    const name = String(body.name ?? '').trim()
    // Owner + verified device + the emailed code; returns the login name.
    const { username } = await rpc<{ username: string }>(db, 'prepare_worker', { p_name: name, p_code: String(body.code ?? '') })
    const { data, error } = await admin.auth.admin.createUser({ email: loginEmail(username), password, email_confirm: true })
    if (error || !data.user) throw new Refusal(error?.message ?? 'Could not create the login')
    try {
      await rpc(admin, 'add_worker_profile', { p_owner: user.id, p_id: data.user.id, p_name: name, p_username: username })
    } catch (e) {
      await admin.auth.admin.deleteUser(data.user.id) // no login without a profile
      throw e
    }
    return { ok: true }
  }
  if (body.action === 'reset') {
    const password = checkPassword(body.password)
    const workerId = String(body.workerId ?? '')
    // Owner check, ends the worker's sessions, logs it.
    await rpc(db, 'worker_password_reset', { p_worker: workerId })
    const { error } = await admin.auth.admin.updateUserById(workerId, { password })
    if (error) throw new Refusal(error.message)
    return { ok: true }
  }
  throw new Refusal('Unknown action')
})
