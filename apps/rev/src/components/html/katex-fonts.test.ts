import katexPkg from 'katex/package.json'
import { describe, expect, it } from 'vitest'
import { KATEX_FONT_CSS, KATEX_VERSION } from './katex-fonts.generated'

describe('inlined KaTeX fonts', () => {
  it('match the installed katex (rerun scripts/katex-fonts.mjs after an upgrade)', () => {
    expect(KATEX_VERSION).toBe(katexPkg.version)
  })
  it('carry every face as a woff2 data URI', () => {
    const faces = KATEX_FONT_CSS.match(/@font-face/g) ?? []
    expect(faces.length).toBeGreaterThanOrEqual(20)
    expect(KATEX_FONT_CSS).not.toContain('url(fonts/')
    expect(KATEX_FONT_CSS).toContain('font-family:KaTeX_Main;font-style:normal;font-weight:400')
  })
})
