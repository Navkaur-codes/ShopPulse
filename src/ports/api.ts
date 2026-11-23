import type { Ports } from '../contracts'
import { createMockPorts } from './mock'

// VITE_DATA_MODE picks the data layer at build time: mock (sample data, default) or supabase.
const mode = import.meta.env.VITE_DATA_MODE ?? 'mock'
if (mode !== 'mock') throw new Error(`VITE_DATA_MODE=${mode} is not available yet`)

export const api: Ports = createMockPorts({ store: sessionStorage })
