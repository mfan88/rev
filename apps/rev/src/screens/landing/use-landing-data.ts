import { useEffect, useMemo, useState } from 'react'
import { liveItems, loadDeck, loadIndex, loadManifest } from '@/lib/packs'
import { progress } from '@/lib/progress'
import { useClient } from '@/lib/session-context'
import { useContentStatus } from '@/lib/use-content-status'
import { useRequest } from '@/lib/use-request'
import type { HomeCourse } from '../home/courses'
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

/** Longest the menu waits for the due counts once the courses are known. */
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
 * list of actions will not change by itself any more.
 */
export function useLandingData(): { data: LandingData; error?: Error; settled: boolean } {
  const client = useClient()
  const { pins } = usePins()
  const { finals, now } = useFinals()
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
  const data = useMemo(
    () => ({ now, finals, pins, courses, cardsDue }),
    [now, finals, pins, courses, cardsDue],
  )
  return { data, error: index.error, settled: useSettled(!!courses, !!cardsDue) }
}
