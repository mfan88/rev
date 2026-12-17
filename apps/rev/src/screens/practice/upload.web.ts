/** On web the picker hands back the browser File; fall back to reading the object URL. */
export type Picked = {
  uri: string
  mimeType?: string | null
  fileName?: string | null
  file?: Blob
}

export async function photoBlob(p: Picked): Promise<Blob> {
  if (p.file) return p.file
  return (await fetch(p.uri)).blob()
}
