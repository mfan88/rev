import { ApiError, type Client } from '@review/api'
import { describe, expect, it, vi } from 'vitest'
import { createConversation, suggestions } from './conversation'
import { decoderStream, ensureTextDecoderStream } from './text-decoder-stream'

type Chat = Client['chat']

/** A stubbed `client.chat`: streams the given deltas, then finishes with a session id. */
const stub = (deltas: string[], sessionId = '11111111-1111-4111-8111-111111111111'): Chat =>
  vi.fn(async (_req, onDelta) => {
    for (const d of deltas) onDelta(d)
    return { sessionId }
  })

const ctx = { course: 'SE3309', item: 'bcnf-1' }

describe('conversation', () => {
  it('streams a reply into the last message and keeps the session id', async () => {
    const c = createConversation({ flushMs: 0 })
    c.open(ctx)
    const chat = stub(['3NF has ', 'one exception.'])
    await c.send(chat, ctx, '  Why not 3NF?  ')
    expect(c.state.messages.map((m) => [m.role, m.text, m.status])).toEqual([
      ['user', 'Why not 3NF?', 'done'],
      ['assistant', '3NF has one exception.', 'done'],
    ])
    expect(c.state.busy).toBe(false)
    expect(chat).toHaveBeenCalledWith(
      { course: 'SE3309', message: 'Why not 3NF?', context: { itemId: 'bcnf-1' } },
      expect.any(Function),
      expect.any(AbortSignal),
    )
    const next = stub(['ok'])
    await c.send(next, ctx, 'And BCNF?')
    expect(vi.mocked(next).mock.calls[0]?.[0].sessionId).toBe(c.sessionId)
  })

  it('shows an error and retries the same question', async () => {
    const c = createConversation({ flushMs: 0 })
    c.open(ctx)
    const fail: Chat = vi.fn(async () => {
      throw new ApiError(502, 'the model request failed')
    })
    await c.send(fail, ctx, 'Hint?')
    const last = c.state.messages[1]
    expect(last?.status).toBe('error')
    expect(last?.text).toContain('the model request failed')
    const ok = stub(['Look at the determinants.'])
    await c.retry(ok, ctx)
    expect(vi.mocked(ok).mock.calls[0]?.[0].message).toBe('Hint?')
    expect(c.state.messages.map((m) => m.text)).toEqual(['Hint?', 'Look at the determinants.'])
  })

  it('ignores sends while busy and clears on a new context', async () => {
    const c = createConversation({ flushMs: 0 })
    c.open(ctx)
    let finish: () => void = () => {}
    const slow: Chat = vi.fn(
      (_r, _d, signal) =>
        new Promise<{ sessionId: string }>((resolve, reject) => {
          finish = () => resolve({ sessionId: 'x' })
          signal?.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )
    const first = c.send(slow, ctx, 'one')
    await c.send(slow, ctx, 'two')
    expect(slow).toHaveBeenCalledTimes(1)
    c.open({ course: 'SE3309', section: 'normalization' })
    expect(c.state).toMatchObject({ messages: [], busy: false })
    finish()
    await first
    expect(c.state.messages).toEqual([])
  })

  it('stop keeps the streamed text', async () => {
    const c = createConversation({ flushMs: 0 })
    c.open(ctx)
    const hang: Chat = vi.fn((_r, onDelta, signal) => {
      onDelta('Partial')
      return new Promise<{ sessionId: string }>((_res, reject) =>
        signal?.addEventListener('abort', () => reject(new Error('aborted'))),
      )
    })
    const p = c.send(hang, ctx, 'q')
    await new Promise((r) => setTimeout(r, 5))
    c.stop()
    await p
    expect(c.state.messages[1]).toMatchObject({ text: 'Partial', status: 'done' })
    expect(c.state.busy).toBe(false)
  })

  it('suggests follow-ups for the context', () => {
    expect(suggestions(ctx, false)[0]).toBe('Explain the answer')
    expect(suggestions({ course: 'X', section: 's' }, true)).toContain('Quiz me on this')
  })
})

describe('TextDecoderStream fallback', () => {
  it('decodes a split multi-byte character', async () => {
    const bytes = new TextEncoder().encode('é→ok')
    const src = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes.slice(0, 1))
        c.enqueue(bytes.slice(1))
        c.close()
      },
    })
    let out = ''
    const reader = src.pipeThrough(decoderStream()).getReader()
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      out += value
    }
    expect(out).toBe('é→ok')
  })

  it('installs only when missing', () => {
    expect(ensureTextDecoderStream({ TextDecoderStream: () => {} })).toBe(false)
    const g: Record<string, unknown> = { TextDecoder, TransformStream }
    expect(ensureTextDecoderStream(g)).toBe(true)
    expect(typeof g.TextDecoderStream).toBe('function')
  })
})

describe('panel additions', () => {
  it('sends the Tutor mode prompt but shows what was typed, and retries with the prompt', async () => {
    const c = createConversation({ flushMs: 0, now: () => 42 })
    const fail: Chat = vi.fn(async () => {
      throw new Error('boom')
    })
    await c.send(fail, { course: 'SE3309' }, 'What is BCNF?', (t) => `[hint] ${t}`)
    expect(c.state.messages[0]).toMatchObject({
      text: 'What is BCNF?',
      prompt: '[hint] What is BCNF?',
      at: 42,
    })
    expect(vi.mocked(fail).mock.calls[0]?.[0].message).toBe('[hint] What is BCNF?')
    const ok = stub(['ok'])
    await c.retry(ok, { course: 'SE3309' })
    expect(vi.mocked(ok).mock.calls[0]?.[0].message).toBe('[hint] What is BCNF?')
  })

  it('regenerates the last reply and clears the chat and session', async () => {
    const c = createConversation({ flushMs: 0 })
    await c.send(stub(['first']), { course: 'SE3309' }, 'Hi')
    const again = stub(['second'])
    await c.regenerate(again, { course: 'SE3309' })
    expect(c.state.messages.map((m) => m.text)).toEqual(['Hi', 'second'])
    expect(vi.mocked(again).mock.calls[0]?.[0].message).toBe('Hi')
    c.clear()
    expect(c.state.messages).toEqual([])
    expect(c.sessionId).toBeUndefined()
  })
})
