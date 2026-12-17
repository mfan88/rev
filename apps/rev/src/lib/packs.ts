/**
 * Course packs from the server (`/packs/...`), the same files the web app reads. Every file is
 * saved on the device (`pack-cache.ts`), so a course opened once keeps working offline; Home
 * calls `saveCourseOffline` to download whole courses in the background.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Client } from '@review/api'
import type { Bank, CourseIndex, Deck, Exam, Item, Manifest, SearchEntry } from '@review/schema'
import { createPackCache, type Fetch } from './pack-cache'
import { courseFiles } from './pack-files'

const cache = createPackCache({ kv: AsyncStorage })

const fetcher =
  (client: Client): Fetch =>
  async (key, etag) => {
    const f = await client.pack(key, etag)
    return f.notModified ? null : { etag: f.etag, text: await f.body.text() }
  }

async function get<T>(client: Client, key: string, as: 'json' | 'text' = 'json'): Promise<T> {
  const text = await cache.text(fetcher(client), key)
  return (as === 'json' ? JSON.parse(text) : text) as T
}

/** Forgets what this launch has read; saved copies on the device stay. */
export const clearPackCache = () => cache.clearMemory()

export const loadIndex = (c: Client) => get<CourseIndex>(c, 'index.json')
export const loadManifest = (c: Client, code: string) => get<Manifest>(c, `${code}/manifest.json`)
/** A Learn section's HTML. */
export const loadDoc = (c: Client, code: string, section: string) =>
  get<string>(c, `${code}/docs/${section}.html`, 'text')
export const loadDeck = (c: Client, code: string, kind: 'cards' | 'practice' | 'diagrams') =>
  get<Deck>(c, `${code}/${kind}.json`)
export const loadExam = (c: Client, code: string, id: string) =>
  get<Exam>(c, `${code}/exams/${id}.json`)
export const loadBank = (c: Client, code: string, id: string) =>
  get<Bank>(c, `${code}/banks/${id}.json`)
export const loadSearch = (c: Client, code: string) => get<SearchEntry[]>(c, `${code}/search.json`)
export const liveItems = (deck: Deck): Item[] => deck.items.filter((i) => !i.retired)

/** Downloads a whole course for offline use. Resolves with how many files failed. */
export async function saveCourseOffline(c: Client, code: string): Promise<number> {
  const m = await loadManifest(c, code)
  return cache.prefetch(fetcher(c), courseFiles(m))
}
