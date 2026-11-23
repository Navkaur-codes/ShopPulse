import type { Ports } from '../contracts'
import { createMockPorts } from './mock'
import { createSupabasePorts } from './supabase'

// VITE_DATA_MODE picks the data layer at build time: mock (sample data, the default) or supabase.
function pick(): Ports {
  const env = import.meta.env
  if ((env.VITE_DATA_MODE ?? 'mock') === 'mock') return createMockPorts({ store: sessionStorage })
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are needed in supabase mode')
  return createSupabasePorts(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
}

export const api: Ports = pick()
