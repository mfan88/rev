/**
 * Pairing state for the whole app. `useSession()` gives the status and pair/unpair actions;
 * `useClient()` gives the typed API client for the paired server (screens use only this).
 */
import type { Client } from '@review/api'
import { createContext, type ReactNode, use, useEffect, useMemo, useState } from 'react'
import { streamingFetch } from './fetch'
import { secureStorage } from './secure-storage'
import {
  clientFor,
  normalizeBaseUrl,
  parseSession,
  SESSION_KEY,
  type Session,
  serializeSession,
} from './session'

export type PairInput = {
  baseUrl: string
  code: string
  name: string
  access?: { id: string; secret: string }
}

type State =
  | { status: 'loading' }
  | { status: 'unpaired' }
  | { status: 'paired'; session: Session; client: Client }

type Value = State & {
  pair: (input: PairInput) => Promise<void>
  /** Forgets this device's key locally. Revoking it on the server is a separate call. */
  unpair: () => Promise<void>
}

const SessionContext = createContext<Value | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    secureStorage
      .get(SESSION_KEY)
      .then((raw) => setSession(parseSession(raw)))
      .catch(() => setSession(null))
  }, [])

  const value = useMemo<Value>(() => {
    const pair = async ({ baseUrl, code, name, access }: PairInput) => {
      const url = normalizeBaseUrl(baseUrl)
      if (!url) throw new Error('Enter the server address, starting with https://')
      const { id, key } = await clientFor({ baseUrl: url, access }, streamingFetch).pair(
        code.trim(),
        name.trim(),
      )
      const next: Session = { baseUrl: url, key, deviceId: id, ...(access ? { access } : {}) }
      await secureStorage.set(SESSION_KEY, serializeSession(next))
      setSession(next)
    }
    const unpair = async () => {
      await secureStorage.remove(SESSION_KEY)
      setSession(null)
    }
    const state: State =
      session === undefined
        ? { status: 'loading' }
        : session === null
          ? { status: 'unpaired' }
          : { status: 'paired', session, client: clientFor(session, streamingFetch) }
    return { ...state, pair, unpair }
  }, [session])

  return <SessionContext value={value}>{children}</SessionContext>
}

export function useSession(): Value {
  const v = use(SessionContext)
  if (!v) throw new Error('useSession outside SessionProvider')
  return v
}

/** The API client. Only call it under the paired part of the tree (every route but /pair). */
export function useClient(): Client {
  const s = useSession()
  if (s.status !== 'paired') throw new Error('useClient before pairing')
  return s.client
}
