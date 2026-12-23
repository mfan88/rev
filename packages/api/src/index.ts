/**
 * Typed client for the rev server (in rev-backend), shared by the iPhone and Mac apps.
 * It runs anywhere `fetch` does: React Native, the Expo web build in Tauri, and Node.
 *
 * Every route but `/health` and `/devices/pair` needs the device key from pairing. Requests
 * from outside the home network also pass Cloudflare Access, with the service token as headers.
 * Route contracts are pinned by `index.test.ts`, which runs this client against the real server.
 */
import type { Course } from '@review/grades'
import type { CourseIndex, GradeResult, ReviewEvent } from '@review/schema'

export type { Course } from '@review/grades'

export type ClientOptions = {
  /** e.g. `https://api.zuxi.me`, without a trailing slash. */
  baseUrl: string
  /** Device key from `pair()`, `rev_…`. */
  key?: string
  /** Cloudflare Access service token. */
  access?: { id: string; secret: string }
  /** Defaults to the global `fetch`. */
  fetch?: typeof fetch
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export type Health = {
  ok: boolean
  queue: { active: number; pending: number }
  disk: { free: number; total: number } | null
  lastBackup: string | null
}
export type Device = {
  id: string
  name: string
  created: number
  last_seen: number | null
  revoked: number | null
}
export type Backup = { at: string; snapshot: string; count: number }
export type ChatRequest = {
  course: string
  message: string
  sessionId?: string
  context?: { section?: string; itemId?: string }
}
export type Judgement = {
  correct: boolean
  /** Share of the marks, 0..1. Absent from an older server. */
  score?: number
  feedback: string
}
export type RoundState = {
  v: 1
  round: number
  order: string[]
  queue: string[]
  misses: Record<string, number>
  updated: number
}
/** Result of a last-write-wins PUT or DELETE: whether it was kept, and the stored stamp after it. */
export type Write = { stored: boolean; updated: number }
export type GradeCourse = { id: string; semester: string; course: Course; updated: number }
export type Grades = { courses: GradeCourse[]; deleted: { id: string; updated: number }[] }
export type UploadType = 'outline' | 'lecture' | 'handout' | 'assignment' | 'project'
/** One stored file, as `POST /uploads` returns it. */
export type Upload = {
  id: string
  course: string
  type: UploadType
  filename: string
  size: number
  sha256: string
  created: number
}
export type JobStatus = 'queued' | 'running' | 'paused' | 'done' | 'failed'
/** A pack job: the content agents turning one upload into study material. */
export type Job = {
  id: string
  course: string
  type: string
  files: string[]
  status: JobStatus
  attempts: number
  created: number
  started: number | null
  finished: number | null
  /** When a job paused by the Claude plan's usage limit is tried again. */
  retryAt: number | null
  error: string | null
  /** What the run added, once it is done. */
  summary: string | null
}
/** An assignment with a due date on D2L. */
export type Assignment = {
  id: string
  /** Pack code, such as `PHYS2300`. */
  course: string
  title: string
  /** ISO time in UTC. */
  due: string
  submitted: boolean
}
/** A file to upload: a Blob needs a name, a File carries its own. */
export type UploadFile = File | { name: string; blob: Blob }
/** A pack file: `notModified` when the server matched `etag`, so the cached copy is current. */
export type PackFile =
  | { notModified: true; etag: string }
  | { notModified: false; etag: string | null; body: Response }

/** Every downloadable pack key with its SHA-256; `version` changes when any file does. */
export type SyncManifest = { version: string; files: Record<string, string> }
export type ManifestResult =
  | { notModified: true }
  | { notModified: false; etag: string; manifest: SyncManifest }

const path = (s: string) => encodeURIComponent(s)

/** Incremental SSE parser: feed text chunks, get complete events. */
export function sseParser() {
  let buf = ''
  return (chunk: string): { event: string; data: string }[] => {
    buf = (buf + chunk).replace(/\r\n?/g, '\n')
    const out: { event: string; data: string }[] = []
    let i = buf.indexOf('\n\n')
    while (i >= 0) {
      const block = buf.slice(0, i)
      buf = buf.slice(i + 2)
      let event = 'message'
      const data: string[] = []
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
      }
      if (data.length) out.push({ event, data: data.join('\n') })
      i = buf.indexOf('\n\n')
    }
    return out
  }
}

export function createClient(opts: ClientOptions) {
  const doFetch = opts.fetch ?? ((input, init) => fetch(input, init))

  async function send(route: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers)
    if (opts.key) headers.set('authorization', `Bearer ${opts.key}`)
    if (opts.access) {
      headers.set('cf-access-client-id', opts.access.id)
      headers.set('cf-access-client-secret', opts.access.secret)
    }
    const res = await doFetch(`${opts.baseUrl}${route}`, { ...init, headers })
    if (!res.ok && res.status !== 304) {
      const body = (await res.json().catch(() => null)) as { error?: unknown } | null
      throw new ApiError(res.status, typeof body?.error === 'string' ? body.error : res.statusText)
    }
    return res
  }

  async function json<T>(route: string, init?: RequestInit): Promise<T> {
    return (await (await send(route, init)).json()) as T
  }

  const body = (method: string, data: unknown, signal?: AbortSignal): RequestInit => ({
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
    signal,
  })

  return {
    health: () => json<Health>('/health'),

    /** Trade a pairing code from `node src/cli.ts pair` for this device's key. */
    pair: (code: string, name: string) =>
      json<{ id: string; key: string }>('/devices/pair', body('POST', { code, name })),
    devices: () => json<{ devices: Device[]; current: string }>('/devices'),
    revokeDevice: (id: string) =>
      json<{ revoked: true }>(`/devices/${path(id)}`, { method: 'DELETE' }),

    backups: () => json<{ latest: Backup | null }>('/backups'),

    courses: () => json<CourseIndex | { courses: string[] }>('/courses'),
    /** A pack file such as `SE3309/manifest.json`. Pass the cached copy's ETag to revalidate. */
    async pack(key: string, etag?: string, signal?: AbortSignal): Promise<PackFile> {
      const route = `/packs/${key.split('/').map(path).join('/')}`
      const res = await send(route, { headers: etag ? { 'if-none-match': etag } : {}, signal })
      if (res.status === 304) return { notModified: true, etag: etag ?? '' }
      return { notModified: false, etag: res.headers.get('etag'), body: res }
    },

    /** The sync manifest. Pass the last result's ETag to get `notModified` when nothing changed. */
    async manifest(etag?: string, signal?: AbortSignal): Promise<ManifestResult> {
      const res = await send('/sync/manifest', {
        headers: etag ? { 'if-none-match': etag } : {},
        signal,
      })
      if (res.status === 304) return { notModified: true }
      const manifest = (await res.json()) as SyncManifest
      return {
        notModified: false,
        etag: res.headers.get('etag') ?? `"${manifest.version}"`,
        manifest,
      }
    },

    /** Streams a chat reply into `onDelta`; resolves with the session id to continue it. */
    async chat(
      req: ChatRequest,
      onDelta: (text: string) => void,
      signal?: AbortSignal,
    ): Promise<{ sessionId: string }> {
      const res = await send('/chat', body('POST', req, signal))
      if (!res.body) throw new ApiError(502, 'empty reply')
      const parse = sseParser()
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        for (const e of parse(value)) {
          const data = JSON.parse(e.data) as { text?: string; sessionId?: string; message?: string }
          if (e.event === 'delta' && data.text) onDelta(data.text)
          else if (e.event === 'done' && data.sessionId) return { sessionId: data.sessionId }
          else if (e.event === 'error') throw new ApiError(502, data.message ?? 'chat failed')
        }
      }
      throw new ApiError(502, 'chat ended early')
    },

    /** Grades a diagram answer: a PDF, PNG or JPEG. */
    grade(course: string, itemId: string, file: Blob, signal?: AbortSignal) {
      const form = new FormData()
      form.set('course', course)
      form.set('itemId', itemId)
      form.set('file', file)
      return json<GradeResult>('/grade', { method: 'POST', body: form, signal })
    },
    /**
     * Adds course material (PDF, PPTX, DOCX or Markdown, up to 50 MB each, 10 per call).
     * The server checks every file before it keeps any.
     */
    upload(course: string, type: UploadType, files: UploadFile[], signal?: AbortSignal) {
      const form = new FormData()
      form.set('course', course)
      form.set('type', type)
      for (const f of files) {
        if ('blob' in f) form.append('files', f.blob, f.name)
        else form.append('files', f, f.name)
      }
      return json<{ uploads: Upload[]; job: string }>('/uploads', {
        method: 'POST',
        body: form,
        signal,
      })
    },

    /** Pack jobs, newest first (30), optionally for one course. */
    jobs: (course?: string, signal?: AbortSignal) =>
      json<{ jobs: Job[] }>(course ? `/jobs?course=${path(course)}` : '/jobs', { signal }),
    job: (id: string, signal?: AbortSignal) => json<{ job: Job }>(`/jobs/${path(id)}`, { signal }),
    /** Puts a failed or paused job back in the queue. */
    retryJob: (id: string) => json<{ job: Job }>(`/jobs/${path(id)}/retry`, { method: 'POST' }),
    /**
     * Follows a job's log: `onLog` gets the text from the start and then as it grows, `onJob`
     * each status change. Resolves with the last status once the job is done or failed.
     */
    async followJob(
      id: string,
      on: { log: (text: string) => void; job: (job: Job) => void },
      signal?: AbortSignal,
    ): Promise<Job | undefined> {
      const res = await send(`/jobs/${path(id)}/log`, { signal })
      if (!res.body) throw new ApiError(502, 'empty reply')
      const parse = sseParser()
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let last: Job | undefined
      for (;;) {
        const { value, done } = await reader.read()
        if (done) return last
        for (const e of parse(value)) {
          const data = JSON.parse(e.data) as { text?: string; job?: Job }
          if (e.event === 'log' && data.text) on.log(data.text)
          else if (e.event === 'job' && data.job) {
            last = data.job
            on.job(data.job)
          }
        }
      }
    },
    judge: (course: string, itemId: string, answer: string, signal?: AbortSignal) =>
      json<Judgement>('/judge', body('POST', { course, itemId, answer }, signal)),

    /** D2L assignments with a due date, soonest first; recently past ones are included. */
    due: (signal?: AbortSignal) => json<{ assignments: Assignment[] }>('/due', { signal }),

    /** Events received after `since`; keep `now` as the next cursor. */
    progress: (since = 0) =>
      json<{ events: ReviewEvent[]; now: number }>(`/progress?since=${since}`),
    pushProgress: (events: ReviewEvent[]) =>
      json<{ accepted: number }>('/progress', body('POST', events)),

    round: (course: string, deck: string) =>
      json<{ state: RoundState | null; updated: number }>(`/rounds/${path(course)}/${path(deck)}`),
    putRound: (course: string, deck: string, state: RoundState, updated: number) =>
      json<Write>(`/rounds/${path(course)}/${path(deck)}`, body('PUT', { state, updated })),

    /** Every grade-calculator course, plus tombstones for courses deleted on another device. */
    grades: () => json<Grades>('/grades'),
    putGradeCourse: (course: Course, updated: number) =>
      json<Write>(`/grades/courses/${path(course.id)}`, body('PUT', { course, updated })),
    deleteGradeCourse: (id: string, updated: number) =>
      json<Write>(`/grades/courses/${path(id)}`, body('DELETE', { updated })),
  }
}

export type Client = ReturnType<typeof createClient>
