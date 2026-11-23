import { useEffect, useState, type DependencyList } from 'react'
import { api } from './api'

/** Loads data through a port, and again whenever shop data changes (here or on another phone). */
export function useData<T>(load: () => Promise<T>, deps: DependencyList = []) {
  const [state, setState] = useState<{ data?: T; error?: string }>({})
  const [tick, setTick] = useState(0)
  useEffect(() => api.live.subscribe(() => setTick((n) => n + 1)), [])
  useEffect(() => {
    let alive = true
    load().then(
      (data) => alive && setState({ data }),
      (e: unknown) => alive && setState((s) => ({ ...s, error: e instanceof Error ? e.message : 'Something went wrong' })),
    )
    return () => { alive = false }
  }, [tick, ...deps]) // `load` is new each render; `deps` says when it really changes.
  return { ...state, reload: () => setTick((n) => n + 1) }
}
