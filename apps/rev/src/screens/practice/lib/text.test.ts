import { describe, expect, it } from 'vitest'
import { texToText } from './tex'
import {
  clock,
  clozeParts,
  htmlToText,
  itemsByUnit,
  mathToText,
  placeOf,
  snippet,
  typeLabel,
  unitName,
  unitOf,
} from './text'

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
  it('keeps the spacing around math in cloze text', () => {
    const d =
      '<span class="katex"><span class="katex-mathml"><math><semantics><mrow><mi>δ</mi></mrow><annotation encoding="application/x-tex">\\delta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="mord mathnormal">δ</span></span></span></span>'
    expect(mathToText(`A DFA’s ${d} takes a `)).toBe('A DFA’s δ takes a ')
    expect(mathToText('<b>only html</b>')).toBe('<b>only html</b>')
    const plain =
      '<span class="katex" data-tex="xy^iz\\in L"><span class="katex-html" aria-hidden="true"><span class="katex-base"><span class="katex-strut" style="height:1.0191em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">x</span><span class="mord"><span class="mord mathnormal" style="margin-right:0.0359em;">y</span><span class="msupsub"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.8247em;"><span style="top:-3.063em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="katex-sizing reset-size6 size3 mtight"><span class="mord mathnormal mtight">i</span></span></span></span></span></span></span></span><span class="mord mathnormal" style="margin-right:0.044em;">z</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">∈</span><span class="mspace" style="margin-right:0.2778em;"></span></span><span class="katex-base"><span class="katex-strut" style="height:0.6833em;"></span><span class="mord mathnormal">L</span></span></span></span><!--/katex-->'
    expect(mathToText(`so ${plain} holds`)).toBe(`so ${texToText('xy^iz\\in L')} holds`)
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
  it('groups items by unit in course order, numbered like placeOf', () => {
    const m = {
      sections: [
        { id: 'intro', title: 'Intro' },
        { id: 'old', title: 'Old', retired: true, children: [{ id: 'gone', title: 'Gone' }] },
        {
          id: 'norm',
          title: 'Normalization',
          children: [{ id: 'nf', title: 'NF', children: [{ id: 'bcnf', title: 'BCNF' }] }],
        },
      ],
    }
    const card = (id: string, docRef?: string) => ({
      id,
      type: 'short' as const,
      prompt: '',
      accept: ['x'],
      match: 'exact' as const,
      ...(docRef ? { docRef } : {}),
    })
    const items = [
      card('a', 'bcnf'),
      card('b', 'intro'),
      card('c'),
      card('d', 'gone'),
      card('e', 'norm'),
    ]
    const units = itemsByUnit(m, items)
    expect(units.map((u) => [u.id, u.n, u.items.map((i) => i.id)])).toEqual([
      ['intro', 1, ['b']],
      ['norm', 2, ['a', 'e']],
    ])
    expect(unitOf(m, 'bcnf')).toEqual({ id: 'norm', n: 2, title: 'Normalization' })
    expect(unitOf(m, 'gone')).toBeUndefined()
    expect(unitName({ id: 'norm', n: 2, title: 'Normalization' })).toBe('Unit 02 · Normalization')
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
