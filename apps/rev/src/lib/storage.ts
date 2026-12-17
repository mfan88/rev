/**
 * Small local preferences that are not secrets (pinned courses, last Learn section, queued
 * edits): AsyncStorage on iOS, localStorage on web. Values are JSON. Shared: any stream may use
 * it, with keys prefixed by its feature (`home.`, `learn.`, `grades.`).
 */
import AsyncStorage from '@react-native-async-storage/async-storage'

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or unavailable: the preference is just not kept.
  }
}
