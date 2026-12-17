/**
 * "The app may be back online": the app came to the foreground, the browser reported `online`, or a
 * background sync succeeded after failing. Stores that sync with the server (content, progress,
 * grades) listen here so they all catch up together.
 */
import { AppState } from 'react-native'

const listeners = new Set<() => void>()

export function notifyReconnect() {
  for (const fn of listeners) fn()
}

export function onReconnect(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

let wired = false
/** Hooks the platform events up once (called by BackgroundSync). */
export function watchReconnect() {
  if (wired) return
  wired = true
  AppState.addEventListener('change', (s) => s === 'active' && notifyReconnect())
  globalThis.addEventListener?.('online', notifyReconnect)
}
