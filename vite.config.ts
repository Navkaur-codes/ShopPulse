/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  // Unit tests always use the mock data layer, even when a worktree's .env says supabase.
  test: { environment: 'jsdom', env: { VITE_DATA_MODE: 'mock' } },
})
