/** Regrades a submitted exam's short answers with Claude; each result is saved as it arrives. */
import type { Item } from '@review/schema'
import { useEffect, useRef, useState } from 'react'
import { useClient } from '@/lib/session-context'
import type { ExamAction, ExamState } from './lib/exam'
import { regradable, regradeAll } from './lib/regrade'

export type Regrade = {
  /** Answers that can still be regraded (failed ones included). */
  todo: number
  running: boolean
  done: number
  total: number
  /** Calls that failed in the last run. */
  failed: number
  start(): void
}

export function useRegrade({
  code,
  items,
  s,
  dispatch,
  auto,
}: {
  code: string
  items: Item[]
  s: ExamState
  dispatch: (a: ExamAction) => void
  /** Start on mount when there is anything to regrade. */
  auto: boolean
}): Regrade {
  const client = useClient()
  const todo = regradable(items, s)
  // An automatic run counts as running from the first render, so the button never flashes.
  const [run, setRun] = useState(() => ({
    running: auto && todo.length > 0,
    done: 0,
    total: todo.length,
    failed: 0,
  }))
  const active = useRef<AbortController>(undefined)
  const save = useRef(dispatch)
  useEffect(() => {
    save.current = dispatch
  })

  const start = () => {
    if (active.current || !todo.length) return
    const ctrl = new AbortController()
    active.current = ctrl
    setRun({ running: true, done: 0, total: todo.length, failed: 0 })
    void regradeAll(
      todo,
      (id, text, signal) => client.judge(code, id, text, signal),
      {
        graded(id, points, feedback) {
          save.current({ type: 'judge', id, points, feedback })
          setRun((r) => ({ ...r, done: r.done + 1 }))
        },
      },
      ctrl.signal,
    ).then(({ failed }) => {
      if (ctrl.signal.aborted) return
      active.current = undefined
      setRun((r) => ({ ...r, running: false, failed }))
    })
  }

  // Leaving aborts and clears the run, so an effect that mounts twice starts a fresh one.
  // Mount and unmount only: later renders must not restart or abort it.
  useEffect(() => {
    if (auto) start()
    return () => {
      active.current?.abort()
      active.current = undefined
      setRun((r) => ({ ...r, running: false }))
    }
  }, [])

  return { todo: todo.length, ...run, start }
}
