import { useEffect, useMemo, useState } from 'react'
import { AppState } from 'react-native'
import { useGrades } from '@/screens/grades/store'
import { type Finals, finalsFrom, msToNextFinalsChange, packCode, upcomingFinals } from './courses'

/** Longest wait between clock checks, so a slept laptop or a changed clock catches up soon. */
const MAX_WAIT = 60 * 60 * 1000

/**
 * The device clock as far as finals care: read again when the app comes to the foreground (or the
 * Mac window gets focus), when a final ends, and at local midnight.
 */
function useFinalsClock(all: Finals): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    // Focus fires often on the Mac; a check every 30 s at most is plenty.
    const tick = () => setNow((prev) => (Date.now() - prev.getTime() < 30_000 ? prev : new Date()))
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick())
    const win = globalThis as { addEventListener?: Window['addEventListener'] }
    const off = globalThis as { removeEventListener?: Window['removeEventListener'] }
    win.addEventListener?.('focus', tick)
    return () => {
      sub.remove()
      off.removeEventListener?.('focus', tick)
    }
  }, [])
  useEffect(() => {
    // +1 s so the timer lands just after the boundary, not a hair before it.
    const wait = Math.min(msToNextFinalsChange(all, now) + 1000, MAX_WAIT)
    const t = setTimeout(() => setNow(new Date()), wait)
    return () => clearTimeout(t)
  }, [all, now])
  return now
}

/**
 * Exam dates to show: the built-in defaults, overridden by the exams saved on grade courses, minus
 * finals that are over by the device clock. `now` is the clock they were checked against.
 */
export function useFinals(): { finals: Finals; now: Date } {
  const { courses } = useGrades()
  const all = useMemo(() => finalsFrom(courses), [courses])
  const now = useFinalsClock(all)
  const finals = useMemo(() => upcomingFinals(all, now), [all, now])
  return { finals, now }
}

/** The grade course for a pack course ("SE3309" → the "SE 3309A" grade course), if there is one. */
export function useGradeCourseFor(code: string) {
  const { courses } = useGrades()
  return useMemo(() => courses.find((c) => packCode(c.code) === code), [courses, code])
}
