/** Pack jobs: labels and the Home banner's choice. Pure functions, tested in model.test.ts. */
import type { Job, JobStatus } from '@review/api'
import type { Tone } from '@/theme/tokens'

export const STATUS: Record<JobStatus, { label: string; tone: Tone }> = {
  queued: { label: 'Waiting', tone: 'neutral' },
  running: { label: 'Building', tone: 'accent' },
  paused: { label: 'Paused', tone: 'warning' },
  done: { label: 'Published', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
}

export const isActive = (j: Job) => j.status === 'queued' || j.status === 'running'

/** "3 min ago", "2 h ago", "yesterday", or the date. */
export function ago(at: number, now: number): string {
  const min = Math.round((now - at) / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  if (h < 48) return 'yesterday'
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/** "L9.pdf", "L9.pdf and L10.pdf", "L9.pdf and 2 more". */
export function filesLabel(files: string[]): string {
  if (files.length <= 1) return files[0] ?? 'Upload'
  if (files.length === 2) return `${files[0]} and ${files[1]}`
  return `${files[0]} and ${files.length - 1} more`
}

/** The status line under a job: what it is doing or what came of it. */
export function detail(j: Job, now: number): string {
  if (j.status === 'queued') return `Waiting to start · added ${ago(j.created, now)}`
  if (j.status === 'running')
    return `Building the study pack · started ${ago(j.started ?? j.created, now)}`
  if (j.status === 'paused')
    return j.retryAt
      ? `Claude usage limit reached · tries again ${new Date(j.retryAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
      : 'Claude usage limit reached'
  if (j.status === 'failed') return j.error?.split('\n')[0] ?? 'Failed'
  return j.summary ?? 'Published'
}

/**
 * What Home shows: a job still building, else one published or failed in the last day that has
 * not been dismissed. Newest first, as the server lists them.
 */
export function bannerJob(jobs: Job[], dismissed: string[], now: number): Job | undefined {
  const active = jobs.find((j) => isActive(j) || j.status === 'paused')
  if (active) return active
  return jobs.find(
    (j) =>
      (j.status === 'done' || j.status === 'failed') &&
      !dismissed.includes(j.id) &&
      now - (j.finished ?? 0) < 24 * 3600_000,
  )
}
