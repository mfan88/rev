/** A picked photo as a Blob for `client.grade` (expo-file-system's File is a Blob that expo/fetch uploads). */
import { File } from 'expo-file-system'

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

/** Native file URIs stay readable; nothing to remember. */
export function rememberPhoto(_p: Picked): void {}

export async function photoBlob(p: Picked): Promise<Blob> {
  return new File(p.uri)
}
