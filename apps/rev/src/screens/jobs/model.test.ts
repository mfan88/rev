import type { Job } from '@review/api'
import { describe, expect, it } from 'vitest'
import { ago, bannerJob, detail, filesLabel } from './model'

const NOW = Date.UTC(2026, 11, 17, 15)
const job = (over: Partial<Job>): Job => ({
  id: 'j',
  course: 'SE3352',
  type: 'lecture',
  files: ['L9.pdf'],
  status: 'done',
  attempts: 1,
  created: NOW - 3600_000,
  started: NOW - 3500_000,
  finished: NOW - 600_000,
  retryAt: null,
  error: null,
  summary: 'Added 30 cards.',
  ...over,
})

describe('jobs model', () => {
  it('labels times and files', () => {
    expect(ago(NOW - 20_000, NOW)).toBe('just now')
    expect(ago(NOW - 5 * 60_000, NOW)).toBe('5 min ago')
    expect(ago(NOW - 3 * 3600_000, NOW)).toBe('3 h ago')
    expect(filesLabel(['a.pdf', 'b.pdf'])).toBe('a.pdf and b.pdf')
    expect(filesLabel(['a.pdf', 'b.pdf', 'c.pdf'])).toBe('a.pdf and 2 more')
  })

  it('says what a job did or why it stopped', () => {
    expect(detail(job({}), NOW)).toBe('Added 30 cards.')
    expect(detail(job({ status: 'failed', error: 'pnpm install failed\nlog' }), NOW)).toBe(
      'pnpm install failed',
    )
    expect(detail(job({ status: 'queued' }), NOW)).toBe('Waiting to start · added 1 h ago')
  })

  it('shows a running job first, then a recent result not dismissed', () => {
    const done = job({ id: 'd' })
    const running = job({ id: 'r', status: 'running' })
    expect(bannerJob([done, running], [], NOW)?.id).toBe('r')
    expect(bannerJob([done], [], NOW)?.id).toBe('d')
    expect(bannerJob([done], ['d'], NOW)).toBeUndefined()
    expect(bannerJob([job({ finished: NOW - 2 * 24 * 3600_000 })], [], NOW)).toBeUndefined()
  })
})
