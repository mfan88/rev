/**
 * Course packs. Every screen reads from the device's offline copy (`content-mirror.ts`), which
 * `BackgroundSync` keeps in line with the server; a file not saved yet comes from `/packs/...`.
 */
import type { Client } from '@review/api'
import type { Bank, CourseIndex, Deck, Exam, Item, Manifest, SearchEntry } from '@review/schema'
import { createContentMirror, type MirrorApi } from './content-mirror'
import { mirrorStore } from './mirror-store'

export const mirror = createContentMirror({ store: mirrorStore })

/** The server side of a sync, through the typed client. */
export const mirrorApi = (client: Client): MirrorApi => ({
  manifest: (etag) => client.manifest(etag),
  async file(key) {
    const f = await client.pack(key)
    if (f.notModified) throw new Error(`unexpected 304 for ${key}`)
    return f.body.text()
  },
})

const apis = new WeakMap<Client, MirrorApi>()
const apiFor = (client: Client) => {
  let api = apis.get(client)
  if (!api) {
    api = mirrorApi(client)
    apis.set(client, api)
  }
  return api
}

async function get<T>(client: Client, key: string, as: 'json' | 'text' = 'json'): Promise<T> {
  const text = await mirror.text(apiFor(client), key)
  return (as === 'json' ? JSON.parse(text) : text) as T
}

/** Downloads what changed on the server and drops what is gone. */
export const syncContent = (client: Client) => mirror.sync(apiFor(client))

/** Forgets what this launch has read; the device copy stays. */
export const clearPackCache = () => mirror.clearMemory()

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
