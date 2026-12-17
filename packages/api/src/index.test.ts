/**
 * Client behaviour against a stub `fetch`. The route contracts themselves are pinned in
 * rev-backend, which runs this client against the real server app.
 */
import { expect, it } from 'vitest'
import { ApiError, createClient, sseParser } from './index.ts'

type Call = { url: string; headers: Headers; method: string }

function stub(respond: (call: Call) => Response) {
  const calls: Call[] = []
  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = {
      url: String(input),
      headers: new Headers(init?.headers),
      method: init?.method ?? 'GET',
    }
    calls.push(call)
    return respond(call)
  }
  return { calls, fetch }
}

it('sends the device key and the Access service token', async () => {
  const s = stub(() => Response.json({ devices: [], current: 'd1' }))
  const api = createClient({
    baseUrl: 'http://rev.test',
    key: 'rev_k',
    access: { id: 'id', secret: 'secret' },
    fetch: s.fetch,
  })
  await api.devices()
  const h = s.calls[0]?.headers
  expect(s.calls[0]?.url).toBe('http://rev.test/devices')
  expect(h?.get('authorization')).toBe('Bearer rev_k')
  expect(h?.get('cf-access-client-id')).toBe('id')
  expect(h?.get('cf-access-client-secret')).toBe('secret')
})

it('turns an error body into an ApiError', async () => {
  const s = stub(() => Response.json({ error: 'device key required' }, { status: 401 }))
  const api = createClient({ baseUrl: 'http://rev.test', fetch: s.fetch })
  const err = await api.devices().catch((e: unknown) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect(err).toMatchObject({ status: 401, message: 'device key required' })
})

it('revalidates a pack file and the sync manifest by ETag', async () => {
  const s = stub(({ url, headers }) => {
    if (headers.get('if-none-match') === '"v1"') return new Response(null, { status: 304 })
    if (url.endsWith('/sync/manifest'))
      return Response.json({ version: 'v1', files: {} }, { headers: { etag: '"v1"' } })
    return new Response('{}', { headers: { etag: '"v1"' } })
  })
  const api = createClient({ baseUrl: 'http://rev.test', fetch: s.fetch })
  const file = await api.pack('DEMO101/docs/a b.html')
  expect(s.calls[0]?.url).toBe('http://rev.test/packs/DEMO101/docs/a%20b.html')
  expect(file).toMatchObject({ notModified: false, etag: '"v1"' })
  expect(await api.pack('DEMO101/docs/a b.html', '"v1"')).toMatchObject({ notModified: true })
  const m = await api.manifest()
  expect(m).toEqual({ notModified: false, etag: '"v1"', manifest: { version: 'v1', files: {} } })
  expect(await api.manifest('"v1"')).toEqual({ notModified: true })
})

it('parses SSE split across chunks', () => {
  const parse = sseParser()
  expect(parse('event: delta\ndata: {"te')).toEqual([])
  expect(parse('xt":"hi"}\n\nevent: done\ndata: {}\n\n')).toEqual([
    { event: 'delta', data: '{"text":"hi"}' },
    { event: 'done', data: '{}' },
  ])
})
