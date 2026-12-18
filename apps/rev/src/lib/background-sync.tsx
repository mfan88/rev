/**
 * Keeps a paired device in step without any screen asking. On launch (right after pairing too)
 * and on every reconnect (`reconnect.ts`) it syncs the offline copy of the course packs and review
 * progress (the progress queue lives in `progress.ts`; grades sync in `GradesProvider` on the same
 * signal), and logs republished packs for Settings → Logs (`pack-log.ts`). While the last sync failed it retries on a backoff, 30 s doubling to 5 min.
 */
import type { Client } from '@review/api'
import { useEffect } from 'react'
import { nextRetry } from './background-sync-retry'
import { recordPackUpdates } from './pack-log'
import { loadIndex, syncContent } from './packs'
import { progress } from './progress'
import { notifyReconnect, onReconnect, watchReconnect } from './reconnect'

export function BackgroundSync({ client }: { client: Client }) {
  useEffect(() => {
    watchReconnect()
    let retry: number | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let live = true

    const run = async () => {
      clearTimeout(timer)
      void progress.sync(client)
      const ok = await syncContent(client).then(
        (r) => r.failed === 0,
        () => false,
      )
      if (!live) return
      if (ok) {
        // Note any pack the server republished, for Settings → Logs.
        void loadIndex(client)
          .then((i) => recordPackUpdates(i.courses))
          .catch(() => undefined)
        // Back after a failure: let the other stores catch up too.
        if (retry !== null) {
          retry = null
          notifyReconnect()
        }
        return
      }
      retry = nextRetry(retry)
      timer = setTimeout(run, retry)
    }

    void run()
    // A reconnect skips any backoff wait.
    const off = onReconnect(() => void run())
    return () => {
      live = false
      clearTimeout(timer)
      off()
    }
  }, [client])
  return null
}
