/**
 * Pure parts of the desktop assistant panel (Review Web "App / Assistant Panel", 7:289): the
 * activity rows, the "What would you like to do next?" items and relative times. Kept out of the
 * component so they can be tested without React.
 */
import type { CourseSummary, Manifest } from '@review/schema'
import type { IconName } from '@/components/icon'
import { spacedCode } from '@/screens/home/courses'

export type Activity = { icon: IconName; verb: string; target: string }

export type NextStep = {
  id: 'drill' | 'mock' | 'explain'
  icon: IconName
  title: string
  subtitle: string
  /** A route to open, or none for "Explain a concept" (it fills the composer). */
  href?: string
}

/** "just now", "4 minutes ago", "3 hours ago", "2 days ago", then a date. */
export function ago(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return m === 1 ? '1 minute ago' : `${m} minutes ago`
  const h = Math.round(m / 60)
  if (h < 24) return h === 1 ? '1 hour ago' : `${h} hours ago`
  const d = Math.round(h / 24)
  if (d < 14) return d === 1 ? 'yesterday' : `${d} days ago`
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Newest first. */
const byUpdated = (a: CourseSummary, b: CourseSummary) => b.updated.localeCompare(a.updated)

/** The course the panel talks about: the one on screen, else the most recently updated. */
export function panelCourse(courses: CourseSummary[], code?: string): CourseSummary | undefined {
  if (code) return courses.find((c) => c.code === code) ?? stub(code)
  return [...courses].sort(byUpdated)[0]
}

const stub = (code: string): CourseSummary => ({
  code,
  title: code,
  updated: new Date(0).toISOString(),
  counts: { sections: 0, cards: 0, practice: 0, diagrams: 0, exams: 0 },
})

/**
 * What the study material looks like right now. In a course: when it was last updated and what is
 * ready to study. Elsewhere: the three most recently updated courses.
 */
export function activity(
  courses: CourseSummary[],
  code: string | undefined,
  now: number,
): Activity[] {
  if (!code)
    return [...courses]
      .sort(byUpdated)
      .slice(0, 3)
      .map((c) => ({
        icon: 'pencil-simple',
        verb: 'Updated',
        target: `${spacedCode(c.code)} · ${ago(Date.parse(c.updated), now)}`,
      }))
  const c = courses.find((x) => x.code === code)
  if (!c) return []
  const rows: Activity[] = [
    { icon: 'pencil-simple', verb: 'Updated', target: ago(Date.parse(c.updated), now) },
  ]
  const { practice, cards, exams, banks = 0 } = c.counts
  if (practice)
    rows.push({ icon: 'list-checks', verb: 'Ready', target: plural(practice, 'question') })
  if (cards) rows.push({ icon: 'cards', verb: 'Ready', target: plural(cards, 'flashcard') })
  if (exams + banks && rows.length < 3)
    rows.push({ icon: 'timer', verb: 'Ready', target: plural(exams + banks, 'mock exam') })
  return rows.slice(0, 3)
}

/** "A, B or C" from the first three chapter titles. */
function topics(m: Manifest | undefined): string {
  const titles = (m?.sections ?? [])
    .filter((s) => !s.retired)
    .slice(0, 3)
    .map((s) => s.title.replace(/^(chapter|unit|week|lecture)\s*\d+\s*[:.·-]?\s*/i, ''))
  if (titles.length === 0) return 'Ask about any chapter'
  if (titles.length === 1) return `Ask about ${titles[0]}`
  return `Ask about ${titles.slice(0, -1).join(', ')} or ${titles[titles.length - 1]}`
}

/** The suggestions card. Each item appears only when the course has what it opens. */
export function nextSteps(c: CourseSummary | undefined, m: Manifest | undefined): NextStep[] {
  const steps: NextStep[] = []
  if (c && c.counts.practice > 0)
    steps.push({
      id: 'drill',
      icon: 'target',
      title: 'Drill weak topics',
      subtitle: `${plural(c.counts.practice, 'practice question')}`,
      href: `/course/${c.code}/practice`,
    })
  const mock = m?.banks?.[0] ?? m?.exams[0]
  if (c && mock)
    steps.push({
      id: 'mock',
      icon: 'timer',
      title: 'Take a timed mock',
      subtitle: `${mock.title}, ${mock.durationMin} minutes`,
      href: `/course/${c.code}/exam`,
    })
  steps.push({ id: 'explain', icon: 'lightbulb', title: 'Explain a concept', subtitle: topics(m) })
  return steps
}
