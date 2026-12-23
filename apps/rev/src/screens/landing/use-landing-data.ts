import type { Assignment } from '@review/api'
import { useEffect, useMemo, useState } from 'react'
import { liveItems, loadDeck, loadIndex, loadManifest } from '@/lib/packs'
import { progress } from '@/lib/progress'
import { useClient } from '@/lib/session-context'
import { readJson, writeJson } from '@/lib/storage'
import { useContentStatus } from '@/lib/use-content-status'
import { useRequest } from '@/lib/use-request'
import { useGrades } from '../grades/store'
import { type HomeCourse, MIDTERMS } from '../home/courses'
import { useFinals } from '../home/use-finals'
import { usePins } from '../home/use-pins'
import { countDue, type LandingData } from './menu'

/** Due flashcards per course, counted again after every review or progress sync. */
function useCardsDue(courses: HomeCourse[] | undefined) {
  const client = useClient()
  const [due, setDue] = useState<Record<string, number>>()
  useEffect(() => {
    if (!courses) return
    let live = true
    const count = async () => {
      const entries = await Promise.all(
        courses.map(async (c) => {
          if (!c.counts.cards) return [c.code, 0] as const
          const [deck, states] = await Promise.all([
            loadDeck(client, c.code, 'cards'),
            progress.cardStates(c.code),
          ])
          return [c.code, countDue(liveItems(deck), states, Date.now())] as const
        }),
      )
      if (live) setDue(Object.fromEntries(entries))
    }
    // A deck that cannot be read leaves the counts out; the menu works without them.
    const run = () => void count().catch(() => undefined)
    run()
    const off = progress.subscribe(run)
    return () => {
      live = false
      off()
    }
  }, [courses, client])
  return due
}

const ASSIGNMENTS_KEY = 'landing.assignments'

/**
 * D2L assignments: the last list this device got, then the server's. Offline, or with a server
 * that has no `/due` yet, the last list stays. `asked` once the server has answered or failed,
 * `fresh` once it has sent a list this launch.
 */
function useAssignments(synced: number | null) {
  const client = useClient()
  const [state, setState] = useState<{ list?: Assignment[]; asked: boolean; fresh: boolean }>({
    asked: false,
    fresh: false,
  })
  // A completed sync means the server is back: ask again.
  useEffect(() => {
    const abort = new AbortController()
    const { signal } = abort
    const load = async () => {
      const saved = await readJson<Assignment[] | null>(ASSIGNMENTS_KEY, null)
      if (signal.aborted) return
      if (saved) setState((s) => (s.list ? s : { ...s, list: saved }))
      const res = await client.due(signal).catch(() => undefined)
      if (signal.aborted) return
      const list = Array.isArray(res?.assignments) ? res.assignments : undefined
      setState((s) => ({ list: list ?? s.list, asked: true, fresh: s.fresh || !!list }))
      if (list) void writeJson(ASSIGNMENTS_KEY, list)
    }
    void load()
    return () => abort.abort()
  }, [client, synced])
  return state
}

/** `now`, moved on every minute so countdowns stay right while the screen is open. */
function useMinute(now: Date): Date {
  const [minute, setMinute] = useState(now)
  useEffect(() => {
    const timer = setInterval(() => setMinute(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return minute > now ? minute : now
}

/** Longest the menu waits for the due counts and assignments once the courses are known. */
const SETTLE_MS = 1200

/** True once `ready`, or a moment after `from` is first set, so slow storage cannot hold the menu. */
function useSettled(from: boolean, ready: boolean) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (!from) return
    const timer = setTimeout(() => setLate(true), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [from])
  return from && (ready || late)
}

/**
 * Everything the landing shows about a paired device, from its offline copy. `settled` once the
 * menu can be numbered; what comes later, such as exam dates, must not renumber it.
 */
export function useLandingData(): { data: LandingData; error?: Error; settled: boolean } {
  const client = useClient()
  const { pins } = usePins()
  const { finals, now: checked } = useFinals()
  const now = useMinute(checked)
  const { synced } = useContentStatus()
  const index = useRequest(async () => {
    const { courses } = await loadIndex(client)
    return Promise.all(
      courses.map(async (c): Promise<HomeCourse> => {
        const manifest = await loadManifest(client, c.code).catch(() => undefined)
        return { ...c, term: manifest?.term }
      }),
    )
    // A completed sync may have brought new courses: read again.
  }, [client, synced])
  const courses = index.data
  const cardsDue = useCardsDue(courses)
  const { list: assignments, asked, fresh: assignmentsFresh } = useAssignments(synced)
  const grades = useGrades()
  const exams =
    grades.synced !== null ? 'known' : grades.status === 'offline' ? 'failed' : 'loading'
  const data = useMemo(
    (): LandingData => ({
      now,
      finals,
      midterms: MIDTERMS,
      pins,
      courses,
      cardsDue,
      assignments,
      assignmentsFresh,
      exams,
    }),
    [now, finals, pins, courses, cardsDue, assignments, assignmentsFresh, exams],
  )
  return { data, error: index.error, settled: useSettled(!!courses, !!cardsDue && asked) }
}
