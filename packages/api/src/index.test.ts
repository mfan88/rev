/** Runs the client against the real server app, so a route change that breaks the apps fails here. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { seedCourses } from '@review/grades'
import { expect, it } from 'vitest'
import { createPairCode } from '../../../apps/server/src/devices.ts'
import { ORIGIN, testApp } from '../../../apps/server/src/test-env.ts'
import { ApiError, createClient, sseParser } from './index.ts'

function setup() {
  const t = testApp()
  // Hono's app.request takes the same arguments as fetch and never touches the network.
  const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers)
    if (init?.method && init.method !== 'GET') headers.set('origin', ORIGIN)
    return Promise.resolve(t.app.request(String(input), { ...init, headers }))
  }
  const api = createClient({ baseUrl: 'http://rev.test', key: t.key, fetch })
  return { ...t, api, fetch }
}

it('pairs a new device and uses its key', async () => {
  const { env, fetch, api } = setup()
  const fresh = createClient({ baseUrl: 'http://rev.test', fetch })
  expect((await fresh.health()).ok).toBe(true)
  await expect(fresh.devices()).rejects.toMatchObject({ status: 401 })
  const { key } = await fresh.pair(createPairCode(env.DB), 'iPhone')
  const phone = createClient({ baseUrl: 'http://rev.test', key, fetch })
  const { devices, current } = await phone.devices()
  expect(devices.map((d) => d.name)).toEqual(['test', 'iPhone'])
  expect(await api.revokeDevice(current)).toEqual({ revoked: true })
  await expect(phone.devices()).rejects.toBeInstanceOf(ApiError)
})

it('syncs grade courses with last write wins', async () => {
  const { api } = setup()
  const course = structuredClone(seedCourses[0]!)
  expect(await api.putGradeCourse({ ...course, finalOverride: 88 }, 10)).toEqual({
    stored: true,
    updated: 10,
  })
  expect(await api.putGradeCourse(course, 5)).toEqual({ stored: false, updated: 10 })
  const { courses } = await api.grades()
  expect(courses[0]?.course.finalOverride).toBe(88)
  expect(await api.deleteGradeCourse(course.id, 20)).toEqual({ stored: true, updated: 20 })
  expect(await api.grades()).toEqual({ courses: [], deleted: [{ id: course.id, updated: 20 }] })
})

it('reads and writes progress and rounds', async () => {
  const { api } = setup()
  const event = { id: 'e1', course: 'DEMO101', item: 'q1', grade: 3 as const, at: 1, device: 'd1' }
  expect(await api.pushProgress([event])).toEqual({ accepted: 1 })
  expect((await api.progress(0)).events).toEqual([event])
  const state = { v: 1 as const, round: 1, order: ['a'], queue: ['a'], misses: {}, updated: 1 }
  expect((await api.putRound('DEMO101', 'practice', state, 1)).stored).toBe(true)
  expect((await api.round('DEMO101', 'practice')).state).toEqual(state)
})

it('revalidates a pack file by ETag', async () => {
  const { api, dir } = setup()
  mkdirSync(join(dir, 'packs', 'DEMO101'), { recursive: true })
  writeFileSync(join(dir, 'packs', 'DEMO101', 'manifest.json'), '{"code":"DEMO101"}')
  const first = await api.pack('DEMO101/manifest.json')
  if (first.notModified) throw new Error('expected a body')
  expect(await first.body.json()).toEqual({ code: 'DEMO101' })
  expect(await api.pack('DEMO101/manifest.json', first.etag ?? undefined)).toMatchObject({
    notModified: true,
  })
  await expect(api.pack('DEMO101/agent/rubrics.json')).rejects.toMatchObject({ status: 404 })
})

it('reads the sync manifest and gets a 304 when nothing changed', async () => {
  const { api, dir } = setup()
  mkdirSync(join(dir, 'packs', 'DEMO101', 'agent'), { recursive: true })
  writeFileSync(join(dir, 'packs', 'index.json'), '{"courses":[]}')
  writeFileSync(join(dir, 'packs', 'DEMO101', 'agent', 'rubrics.json'), '{}')
  const first = await api.manifest()
  if (first.notModified) throw new Error('expected a manifest')
  expect(Object.keys(first.manifest.files)).toEqual(['index.json'])
  expect(first.etag).toBe(`"${first.manifest.version}"`)
  expect(await api.manifest(first.etag)).toEqual({ notModified: true })
})

it('parses SSE split across chunks', () => {
  const parse = sseParser()
  expect(parse('event: delta\ndata: {"te')).toEqual([])
  expect(parse('xt":"hi"}\n\nevent: done\ndata: {}\n\n')).toEqual([
    { event: 'delta', data: '{"text":"hi"}' },
    { event: 'done', data: '{}' },
  ])
})

it('uploads course material and surfaces a refused file', async () => {
  const { api } = setup()
  const { uploads, job } = await api.upload('SE3309', 'lecture', [
    new File(['%PDF-1.7'], 'unit13.pdf'),
    { name: 'notes.md', blob: new Blob(['# Notes']) },
  ])
  expect(uploads.map((u) => [u.filename, u.type, u.size])).toEqual([
    ['unit13.pdf', 'lecture', 8],
    ['notes.md', 'lecture', 7],
  ])
  const { jobs } = await api.jobs('SE3309')
  expect(jobs.map((j) => [j.id, j.status, j.files])).toEqual([
    [job, 'queued', ['unit13.pdf', 'notes.md']],
  ])
  expect((await api.job(job)).job.course).toBe('SE3309')
  await expect(api.retryJob(job)).rejects.toMatchObject({ status: 409 })
  await expect(api.upload('SE3309', 'lecture', [new File(['x'], 'run.sh')])).rejects.toMatchObject({
    status: 400,
    message: 'run.sh: only PDF, PPTX, DOCX or Markdown files',
  })
})
