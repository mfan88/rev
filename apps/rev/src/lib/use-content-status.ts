import { useSyncExternalStore } from 'react'
import type { MirrorStatus } from './content-mirror'
import { mirror } from './packs'

/** The offline copy's sync status; `synced` changes after each completed sync. */
export function useContentStatus(): MirrorStatus {
  return useSyncExternalStore(mirror.subscribe, mirror.status, mirror.status)
}

/** "Saving courses for offline · 12 of 340" during the first download, else null. */
export function firstSyncLine(s: MirrorStatus): string | null {
  if (!s.first || s.state !== 'syncing' || s.total === 0) return null
  return `Saving courses for offline · ${s.done} of ${s.total}`
}
