/**
 * The tutor conversation, outside React so it survives closing and reopening the sheet: the
 * messages, the server's `sessionId` (one conversation, as on the web), streaming and retry.
 * The sheet mirrors it with `useSyncExternalStore`.
 */
import type { ChatRequest, Client } from '@review/api'

export type Msg = {
  id: number
  role: 'user' | 'assistant'
  text: string
  /** Assistant only: still streaming, finished, or failed (then `text` is the error). */
  status: 'streaming' | 'done' | 'error'
  /** When the message was created (ms since epoch). */
  at: number
  /** User only: what was sent to the server when it differs from `text` (Tutor mode). */
  prompt?: string
}

export type Context = { course: string; section?: string; item?: string }

export type State = {
  messages: Msg[]
  busy: boolean
  /** The context the messages belong to; a new one clears them. */
  key: string
}

type Chat = Client['chat']

/** How often streamed text is pushed to the screen (each push re-renders a webview on iOS). */
const FLUSH_MS = 60

export const contextKey = (c: Context) => `${c.course}|${c.section ?? ''}|${c.item ?? ''}`

/** A short reason the sheet can show. */
export function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  if (/network|fetch|failed to fetch|load failed/i.test(m)) return "Couldn't reach the server."
  return m ? `The tutor couldn't answer: ${m}.` : "The tutor couldn't answer."
}

export function createConversation(opts: { flushMs?: number; now?: () => number } = {}) {
  const flushMs = opts.flushMs ?? FLUSH_MS
  const now = opts.now ?? Date.now
  let state: State = { messages: [], busy: false, key: '' }
  let sessionId: string | undefined
  let nextId = 1
  let abort: AbortController | undefined
  const listeners = new Set<() => void>()

  const set = (next: State) => {
    state = next
    for (const l of listeners) l()
  }
  const patchLast = (fn: (m: Msg) => Msg) => {
    const last = state.messages[state.messages.length - 1]
    if (!last) return
    set({ ...state, messages: [...state.messages.slice(0, -1), fn(last)] })
  }

  async function run(chat: Chat, ctx: Context, text: string) {
    const ctl = new AbortController()
    abort = ctl
    let pending = ''
    let timer: ReturnType<typeof setTimeout> | undefined
    const flush = () => {
      timer = undefined
      if (!pending || ctl.signal.aborted) return
      const add = pending
      pending = ''
      patchLast((m) => ({ ...m, text: m.text + add }))
    }
    const req: ChatRequest = {
      course: ctx.course,
      message: text,
      ...(sessionId ? { sessionId } : {}),
      ...(ctx.section || ctx.item
        ? {
            context: {
              ...(ctx.section ? { section: ctx.section } : {}),
              ...(ctx.item ? { itemId: ctx.item } : {}),
            },
          }
        : {}),
    }
    try {
      const res = await chat(
        req,
        (delta) => {
          pending += delta
          timer ??= setTimeout(flush, flushMs)
        },
        ctl.signal,
      )
      if (ctl.signal.aborted) return
      if (timer) clearTimeout(timer)
      flush()
      sessionId = res.sessionId
      patchLast((m) => ({ ...m, status: 'done' }))
    } catch (e) {
      if (timer) clearTimeout(timer)
      if (ctl.signal.aborted) return
      patchLast((m) => ({ ...m, status: 'error', text: errorText(e) }))
    } finally {
      if (abort === ctl) {
        abort = undefined
        set({ ...state, busy: false })
      }
    }
  }

  return {
    get state(): State {
      return state
    },
    get sessionId(): string | undefined {
      return sessionId
    },
    subscribe(fn: () => void): () => void {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },

    /** Starts over when the sheet opens for another question or section. */
    open(ctx: Context) {
      const key = contextKey(ctx)
      if (key === state.key) return
      abort?.abort()
      abort = undefined
      set({ messages: [], busy: false, key })
    },

    /** `prompt` turns the visible text into what the server gets (e.g. a Tutor mode prefix). */
    send(chat: Chat, ctx: Context, text: string, prompt?: (text: string) => string): Promise<void> {
      const t = text.trim()
      if (!t || state.busy) return Promise.resolve()
      const ask = prompt ? prompt(t) : t
      const at = now()
      set({
        ...state,
        busy: true,
        messages: [
          ...state.messages,
          {
            id: nextId++,
            role: 'user',
            text: t,
            status: 'done',
            at,
            ...(ask !== t ? { prompt: ask } : {}),
          },
          { id: nextId++, role: 'assistant', text: '', status: 'streaming', at },
        ],
      })
      return run(chat, ctx, ask)
    },

    /** Re-asks the last question after a failed reply. */
    retry(chat: Chat, ctx: Context): Promise<void> {
      const msgs = state.messages
      const last = msgs[msgs.length - 1]
      const ask = msgs[msgs.length - 2]
      if (state.busy || last?.status !== 'error' || ask?.role !== 'user') return Promise.resolve()
      set({
        ...state,
        busy: true,
        messages: [
          ...msgs.slice(0, -1),
          { id: nextId++, role: 'assistant', text: '', status: 'streaming', at: now() },
        ],
      })
      return run(chat, ctx, ask.prompt ?? ask.text)
    },

    /** Re-asks the question behind the last finished reply, replacing that reply. */
    regenerate(chat: Chat, ctx: Context): Promise<void> {
      const msgs = state.messages
      const last = msgs[msgs.length - 1]
      const ask = msgs[msgs.length - 2]
      if (state.busy || last?.role !== 'assistant' || ask?.role !== 'user') return Promise.resolve()
      set({
        ...state,
        busy: true,
        messages: [
          ...msgs.slice(0, -1),
          { id: nextId++, role: 'assistant', text: '', status: 'streaming', at: now() },
        ],
      })
      return run(chat, ctx, ask.prompt ?? ask.text)
    },

    /** Starts a new conversation: stops any reply and forgets the server session. */
    clear() {
      abort?.abort()
      abort = undefined
      sessionId = undefined
      set({ messages: [], busy: false, key: state.key })
    },

    /** Stops a reply in flight (the sheet closed). Keeps what streamed so far. */
    stop() {
      if (!abort) return
      abort.abort()
      abort = undefined
      const last = state.messages[state.messages.length - 1]
      if (last?.status === 'streaming')
        patchLast((m) => ({ ...m, status: m.text ? 'done' : 'error', text: m.text || 'Stopped.' }))
      set({ ...state, busy: false })
    },
  }
}

export type Conversation = ReturnType<typeof createConversation>

/** One conversation for the app, as on the web. */
export const conversation = createConversation()

/**
 * The desktop assistant panel's conversation. Separate from the iPhone sheet's so opening the
 * sheet for a question does not wipe the panel. It follows the course on screen without starting
 * over: the server labels each turn with its course.
 */
export const panelConversation = createConversation()

/** Tutor mode: guide with hints and questions instead of handing over the answer. */
export const tutorPrompt = (text: string) =>
  `[Tutor mode: guide me step by step with hints and short questions, and only give the full answer if I ask for it.]\n\n${text}`

/** Follow-up prompts for the chips. */
export function suggestions(ctx: Context, hasReply: boolean): string[] {
  if (ctx.item)
    return hasReply
      ? ['Explain it more simply', 'Give me another one', 'What should I remember?']
      : ['Explain the answer', 'Give me a hint', 'Why are the others wrong?']
  if (ctx.section)
    return hasReply
      ? ['Give me an example', 'Quiz me on this', 'Explain it more simply']
      : ['Summarize this section', 'Quiz me on this', 'Give me an example']
  return hasReply
    ? ['Give me an example', 'Quiz me on this']
    : ['What should I study first?', 'Quiz me on this course']
}
