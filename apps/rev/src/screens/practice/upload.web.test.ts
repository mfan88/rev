import { afterEach, describe, expect, it, vi } from 'vitest'
import { PhotoGoneError, photoBlob, rememberPhoto } from './upload.web'

afterEach(() => vi.unstubAllGlobals())

describe('photoBlob (web)', () => {
  it('prefers the picked file', async () => {
    const file = new Blob(['x'], { type: 'image/png' })
    expect(await photoBlob({ uri: 'blob:gone', file })).toBe(file)
  })

  it('finds a remembered blob by uri without fetching', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const file = new Blob(['x'], { type: 'image/png' })
    rememberPhoto({ uri: 'blob:abc', file })
    expect(await photoBlob({ uri: 'blob:abc' })).toBe(file)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('decodes a data uri to a Blob', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const b = await photoBlob({ uri: 'data:image/png;base64,AQID' })
    expect(b.type).toBe('image/png')
    expect(new Uint8Array(await b.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('throws PhotoGoneError when the uri cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('blocked')))
    await expect(photoBlob({ uri: 'blob:dead' })).rejects.toBeInstanceOf(PhotoGoneError)
  })
})
