/**
 * `client.chat` reads the SSE body with `TextDecoderStream`. Expo SDK 58 provides it on every
 * platform (Hermes ships `TextDecoder` from RN 0.88), so this is only a guard for a runtime that
 * has `TextDecoder` and `TransformStream` but not the stream wrapper.
 */

/** A `TextDecoderStream` built from `TextDecoder` + `TransformStream`. */
export function decoderStream(label = 'utf-8'): TransformStream<Uint8Array, string> {
  const decoder = new TextDecoder(label)
  return new TransformStream<Uint8Array, string>({
    transform(chunk, ctl) {
      const s = decoder.decode(chunk, { stream: true })
      if (s) ctl.enqueue(s)
    },
    flush(ctl) {
      const s = decoder.decode()
      if (s) ctl.enqueue(s)
    },
  })
}

/** Installs the fallback when needed. Returns whether it did. */
export function ensureTextDecoderStream(g: Record<string, unknown> = globalThis): boolean {
  if (typeof g.TextDecoderStream === 'function') return false
  if (typeof g.TextDecoder !== 'function' || typeof g.TransformStream !== 'function') return false
  g.TextDecoderStream = function TextDecoderStream(label?: string) {
    return decoderStream(label)
  }
  return true
}
