/**
 * The grades store for the /grades routes: the offline copy in local storage (`lib/storage`), a sync with the
 * server on open, on return to the app and every 30 s while edits wait, and the edit actions the
 * screens call. The merge rules live in `lib/grades-store.ts`.
 */
import { ApiError } from '@review/api'
import { type Course, seedCourses } from '@review/grades'
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { AppState } from 'react-native'
import {
  ackOp,
  courseList,
  deleteCourse,
  dropOp,
  type GradesState,
  mergeServer,
  parseGradesState,
  putCourse,
  STORAGE_KEY,
  seedIfEmpty,
} from '@/lib/grades-store'
import { useClient } from '@/lib/session-context'
import { readJson, writeJson } from '@/lib/storage'

type Status = 'loading' | 'syncing' | 'idle' | 'offline'

type Value = {
  status: Status
  courses: Course[]
  /** Edits saved here but not yet on the server. */
  pending: number
  synced: number | null
  error: string | null
  getCourse: (id: string) => Course | undefined
  save: (course: Course) => void
  remove: (id: string) => void
  sync: () => void
}

const GradesContext = createContext<Value | null>(null)

const RETRY_MS = 30_000

export function GradesProvider({ children }: { children: ReactNode }) {
  const client = useClient()
  const [state, setState] = useState<GradesState | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<GradesState | null>(null)
  const running = useRef(false)

  const commit = useCallback((next: GradesState) => {
    ref.current = next
    setState(next)
    writeJson(STORAGE_KEY, next)
  }, [])

  const sync = useCallback(async () => {
    if (running.current || !ref.current) return
    running.current = true
    setStatus('syncing')
    try {
      // Push first, so the GET that follows already has our edits.
      for (const op of [...ref.current.queue]) {
        try {
          const result =
            op.kind === 'put'
              ? await client.putGradeCourse(op.course, op.updated)
              : await client.deleteGradeCourse(op.id, op.updated)
          commit(ackOp(ref.current, op, result))
        } catch (e) {
          if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 408) {
            commit(dropOp(ref.current, op))
            setError(`The server refused a change: ${e.message}`)
          } else throw e
        }
      }
      commit(mergeServer(ref.current, await client.grades()))
      // First run against an empty server: start from the outline courses and push them.
      const seeded = seedIfEmpty(ref.current, seedCourses)
      if (seeded !== ref.current) {
        commit(seeded)
        for (const op of [...seeded.queue]) {
          if (op.kind !== 'put') continue
          commit(ackOp(ref.current, op, await client.putGradeCourse(op.course, op.updated)))
        }
      }
      setStatus('idle')
      setError((e) => (e?.startsWith('The server refused') ? e : null))
    } catch (e) {
      setStatus('offline')
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      running.current = false
    }
  }, [client, commit])

  // Load the offline copy, then sync.
  useEffect(() => {
    let live = true
    readJson<unknown>(STORAGE_KEY, null).then((raw) => {
      if (!live) return
      const s = parseGradesState(raw)
      ref.current = s
      setState(s)
      sync()
    })
    return () => {
      live = false
    }
  }, [sync])

  // Back in the app: sync. Edits waiting: retry on a timer.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && sync())
    return () => sub.remove()
  }, [sync])
  const pending = state?.queue.length ?? 0
  useEffect(() => {
    if (pending === 0) return
    const t = setInterval(sync, RETRY_MS)
    return () => clearInterval(t)
  }, [pending, sync])

  const value = useMemo<Value>(() => {
    const edit = (fn: (s: GradesState) => GradesState) => {
      if (!ref.current) return
      commit(fn(ref.current))
      sync()
    }
    const courses = state ? courseList(state) : []
    return {
      status,
      courses,
      pending,
      synced: state?.synced ?? null,
      error,
      getCourse: (id) => state?.courses[id]?.course,
      save: (course) => edit((s) => putCourse(s, course)),
      remove: (id) => edit((s) => deleteCourse(s, id)),
      sync,
    }
  }, [state, status, pending, error, commit, sync])

  return <GradesContext value={value}>{children}</GradesContext>
}

export function useGrades(): Value {
  const v = use(GradesContext)
  if (!v) throw new Error('useGrades outside GradesProvider')
  return v
}
