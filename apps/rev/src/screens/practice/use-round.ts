/**
 * The mastery round for one deck, loaded from the device and the server (newest wins) and kept
 * in step: every change is saved locally and pushed; coming back to the app re-reads the
 * server so a round advanced on the web or another phone takes over.
 *
 * As on the web, a round started offline with no copy anywhere stays in memory until a load
 * has read the server, so it can never outrank real progress made elsewhere.
 */
import type { Client } from '@review/api'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import {
  type MasteryState,
  parseMastery,
  reconcile,
  rounds,
  shuffled,
  startMastery,
} from '@/lib/rounds'

/** Strictly later than `after`, so a later edit always outranks the previous one. */
const stamp = (after?: MasteryState) => Math.max(Date.now(), (after?.updated ?? 0) + 1)

export function useRound(
  client: Client,
  course: string,
  deck: string,
  ids: string[] | undefined,
  opts: { mix?: boolean } = {},
) {
  const [state, setState] = useState<MasteryState>()
  const synced = useRef(false)
  const provisional = useRef(false)
  const current = useRef<MasteryState | undefined>(undefined)
  const idsKey = ids?.join('|')
  const mix = !!opts.mix

  const persist = useCallback(
    (next: MasteryState) => {
      if (provisional.current) return
      void rounds.save(client, course, deck, next, { push: synced.current })
    },
    [client, course, deck],
  )

  const show = useCallback((next: MasteryState | undefined) => {
    current.current = next
    setState(next)
  }, [])

  // First load. `idsKey` stands in for `ids`, so a re-render with an equal list does not reload.
  useEffect(() => {
    if (!ids) return
    let live = true
    synced.current = false
    provisional.current = false
    show(undefined)
    rounds.load(client, course, deck).then(({ state: saved0, remote }) => {
      if (!live) return
      if (remote) synced.current = true
      const saved = parseMastery(saved0)
      const now = stamp(saved)
      const next = saved ? reconcile(saved, ids, now) : startMastery(mix ? shuffled(ids) : ids, now)
      if (!saved && !remote) provisional.current = true
      if (!saved || next.updated !== saved.updated) persist(next)
      show(next)
    })
    return () => {
      live = false
    }
  }, [client, course, deck, idsKey, mix, persist, show])

  // Back in the app: adopt a newer server copy.
  useEffect(() => {
    if (!ids) return
    const sub = AppState.addEventListener('change', (s) => {
      const have = current.current
      if (s !== 'active' || !have) return
      rounds.load(client, course, deck).then(({ state: raw, remote }) => {
        const mine = current.current
        if (!mine) return
        if (remote) synced.current = true
        const got = parseMastery(raw)
        if (remote && provisional.current) {
          provisional.current = false
          if (!got) return persist(mine)
        } else if (!got || got.updated <= mine.updated) return
        if (!got) return
        const next = reconcile(got, ids, stamp(got))
        if (next !== got) persist(next)
        show(next)
      })
    })
    return () => sub.remove()
  }, [client, course, deck, idsKey, persist, show])

  /** Replace the round (an answer, review later, next round, restart). */
  const apply = useCallback(
    (fn: (s: MasteryState, now: number) => MasteryState | undefined) => {
      const s = current.current
      if (!s) return
      const next = fn(s, stamp(s))
      if (!next || next === s) return
      persist(next)
      show(next)
    },
    [persist, show],
  )

  return { state, apply }
}
