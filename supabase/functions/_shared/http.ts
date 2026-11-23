// Shared by the Edge Functions. CORS answers only the app's own origins (APP_ORIGINS, comma-separated), never "*".
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2.119.2'

const allowed = (Deno.env.get('APP_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean)

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  return allowed.includes(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' }
    : { Vary: 'Origin' }
}

export const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), 'Content-Type': 'application/json' } })

/** A refusal the app shows as is. */
export class Refusal extends Error {}

export interface Caller { user: User; sessionId: string | null; db: SupabaseClient; admin: SupabaseClient }

/** Wraps a handler: CORS preflight, origin check, the caller's verified login, and plain error replies. */
export function serve(handler: (req: Request, caller: Caller, body: Record<string, unknown>) => Promise<unknown>) {
  Deno.serve(async (req) => {
    const origin = req.headers.get('Origin')
    if (origin && !allowed.includes(origin)) return new Response('Origin not allowed', { status: 403, headers: { Vary: 'Origin' } })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) })
    if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405)
    try {
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
      const url = Deno.env.get('SUPABASE_URL')!
      // The caller's own client: database functions run as them and check their role themselves.
      const db = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })
      const { data, error } = await db.auth.getUser(token)
      if (error || !data.user) return json(req, { error: 'Please log in again' }, 401)
      // getUser verified the token with Auth, so reading its session id from the payload is safe.
      const sessionId = (JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { session_id?: string }).session_id ?? null
      const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
      return json(req, await handler(req, { user: data.user, sessionId, db, admin }, body))
    } catch (e) {
      if (e instanceof Refusal) return json(req, { error: e.message }, 400)
      console.error(e instanceof Error ? e.message : 'unknown error') // never log tokens, codes or personal data
      return json(req, { error: 'Something went wrong. Try again.' }, 500)
    }
  })
}

/** Calls a database function; a refusal from it (raise or {error}) becomes a Refusal. */
export async function rpc<T>(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.rpc(fn, args)
  if (error) throw new Refusal(error.message)
  if (data && typeof data === 'object' && 'error' in data) throw new Refusal(String((data as { error: unknown }).error))
  return data as T
}
