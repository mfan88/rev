/**
 * Keeps a paired device in step without any screen asking: review progress is pushed and pulled
 * when the app starts and whenever it comes back to the foreground (the queue itself lives in
 * `progress.ts`), and on iOS every course is saved for offline use once per launch.
 */
import type { Client } from '@review/api'
import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import { loadIndex, saveCourseOffline } from './packs'
import { progress } from './progress'

let savedThisLaunch = false

/** Downloads every course, one at a time. Web skips it: localStorage is too small for packs. */
async function saveAllOffline(client: Client) {
  if (savedThisLaunch || Platform.OS === 'web') return
  savedThisLaunch = true
  try {
    const index = await loadIndex(client)
    for (const c of index.courses) await saveCourseOffline(client, c.code).catch(() => undefined)
  } catch {
    savedThisLaunch = false
  }
}

export function BackgroundSync({ client }: { client: Client }) {
  useEffect(() => {
    const run = () => {
      void progress.sync(client)
      void saveAllOffline(client)
    }
    run()
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run())
    return () => sub.remove()
  }, [client])
  return null
}
