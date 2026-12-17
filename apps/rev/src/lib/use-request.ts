/**
 * Minimal data hook for one async call: `{ data, error, loading, reload }`. It ignores late
 * results after unmount or a newer call. Good enough for the stubs; a stream that needs caching
 * across screens should add it in `lib/` rather than in a screen.
 */
import { type DependencyList, useCallback, useEffect, useRef, useState } from 'react'

export function useRequest<T>(run: (signal: AbortSignal) => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<{ data?: T; error?: Error; loading: boolean }>({
    loading: true,
  })
  const seq = useRef(0)
  const load = useCallback(() => {
    const n = ++seq.current
    const ctl = new AbortController()
    setState((s) => ({ ...s, loading: true }))
    run(ctl.signal).then(
      (data) => n === seq.current && setState({ data, loading: false }),
      (e: unknown) =>
        n === seq.current &&
        !ctl.signal.aborted &&
        setState({ error: e instanceof Error ? e : new Error(String(e)), loading: false }),
    )
    return () => ctl.abort()
  }, deps)
  useEffect(load, [load])
  return { ...state, reload: load }
}
