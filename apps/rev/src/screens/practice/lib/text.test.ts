import { describe, expect, it } from 'vitest'
import { texToText } from './tex'
import { clock, clozeParts, htmlToText, placeOf, snippet, typeLabel } from './text'

describe('htmlToText', () => {
  it('drops tags, decodes entities and squeezes space', () => {
    expect(htmlToText('<p>A <code>div</code> &amp; <strong>two</strong>&nbsp;buttons</p>')).toBe(
      'A div & two buttons',
    )
    expect(htmlToText('x &rarr; y&#39;s &#x3b1;')).toBe("x → y's α")
  })
  it('turns KaTeX into its TeX source once', () => {
    const k =
      '<span class="katex"><span class="katex-mathml"><math><semantics><mrow><msup><mn>2</mn><mn>256</mn></msup></mrow><annotation encoding="application/x-tex">2^{256}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="mord">2</span></span></span></span>'
    expect(htmlToText(`About ${k} keys`)).toBe('About 2²⁵⁶ keys')
  })
})

describe('texToText', () => {
  it('writes TeX as readable symbols', () => {
    expect(texToText('\\delta : Q \\times \\Sigma \\to Q')).toBe('δ : Q × Σ → Q')
    expect(texToText('q_0, q_{acc}, A_{TM}')).toBe('q₀, q_acc, A_TM')
    expect(texToText('\\{0,1\\}^*')).toBe('{0,1}*')
    expect(texToText('\\frac{n}{2} \\leq n^{2}')).toBe('n/2 ≤ n²')
    expect(texToText('\\text{Hotel} \\div \\Pi_{hotelNo}(\\text{Booking})')).toBe(
      'Hotel ÷ Π_hotelNo(Booking)',
    )
  })
  it('keeps a diagram as its alt text', () => {
    expect(
      htmlToText('<p>See</p><div><picture><img src="data:x" alt="State diagram"></picture></div>'),
    ).toBe('See [State diagram]')
  })
})

describe('labels', () => {
  it('snippet cuts long prompts', () => {
    expect(snippet('<p>abcdef</p>', 4)).toBe('abc…')
  })
  it('type label notices multi-select', () => {
    expect(
      typeLabel({ id: 'a', type: 'mcq', prompt: '', options: ['a', 'b'], answer: [0, 1] }),
    ).toBe('Select all that apply')
    expect(
      typeLabel({ id: 'a', type: 'cloze', prompt: '', text: '', blanks: ['x'], bank: [] }),
    ).toBe('Fill in the blanks')
  })
  it('places an item under its numbered unit', () => {
    const m = {
      sections: [
        { id: 'intro', title: 'Intro' },
        { id: 'old', title: 'Old', retired: true },
        {
          id: 'norm',
          title: 'Normalization',
          children: [{ id: 'bcnf', title: 'BCNF decomposition' }],
        },
      ],
    }
    expect(placeOf(m, 'bcnf')).toEqual({
      unit: 'UNIT 02 · NORMALIZATION',
      title: 'BCNF decomposition',
    })
    expect(placeOf(m, 'nope')).toEqual({})
  })
  it('formats clocks and splits cloze text', () => {
    expect(clock(522_000)).toBe('08:42')
    expect(clock(3_723_000)).toBe('1:02:03')
    expect(clozeParts('TCP is {{0}}-oriented, {{1}}.')).toEqual([
      'TCP is ',
      0,
      '-oriented, ',
      1,
      '.',
    ])
  })
})
