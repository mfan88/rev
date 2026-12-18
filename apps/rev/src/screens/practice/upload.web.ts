/** On web the picker hands back the browser File; its `blob:` URL is not fetchable under the Tauri CSP. */
export type Picked = {
  uri: string
  mimeType?: string | null
  fileName?: string | null
  file?: Blob
}

export class PhotoGoneError extends Error {
  constructor() {
    super('The photo is no longer available.')
    this.name = 'PhotoGoneError'
  }
}

/** Photos picked this session, by uri: exams keep only the uri. */
const remembered = new Map<string, Blob>()

export function rememberPhoto(p: Picked): void {
  if (p.file && p.uri) remembered.set(p.uri, p.file)
}

function decodeDataUri(uri: string): Blob {
  const comma = uri.indexOf(',')
  if (comma < 0) throw new PhotoGoneError()
  const header = uri.slice(5, comma)
  const parts = header.split(';')
  const mime = parts[0] || 'application/octet-stream'
  const body = uri.slice(comma + 1)
  if (!parts.includes('base64')) return new Blob([decodeURIComponent(body)], { type: mime })
  const bin = atob(body)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export async function photoBlob(p: Picked): Promise<Blob> {
  if (p.file) return p.file
  if (!p.uri) throw new PhotoGoneError()
  const kept = remembered.get(p.uri)
  if (kept) return kept
  try {
    if (p.uri.startsWith('data:')) return decodeDataUri(p.uri)
    return await (await fetch(p.uri)).blob()
  } catch {
    throw new PhotoGoneError()
  }
}
