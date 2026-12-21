import type { ClozeItem, McqItem, OrderItem, ShortItem } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { checkCloze, checkMcq, checkOrder, checkShort } from './check'

const base = { id: 'x', prompt: 'p' }
const short = (match: ShortItem['match'], accept: string[]): ShortItem => ({
  ...base,
  type: 'short',
  match,
  accept,
})

describe('check', () => {
  it('mcq compares sets, order-insensitive', () => {
    const m: McqItem = { ...base, type: 'mcq', options: ['a', 'b', 'c'], answer: [0, 2] }
    expect(checkMcq(m, [2, 0]).correct).toBe(true)
    expect(checkMcq(m, [0]).correct).toBe(false)
    expect(checkMcq(m, [0, 1, 2]).correct).toBe(false)
  })
  it('short exact / ci / regex', () => {
    expect(checkShort(short('exact', ['Foo']), ' Foo ').correct).toBe(true)
    expect(checkShort(short('exact', ['Foo']), 'foo').correct).toBe(false)
    expect(checkShort(short('ci', ['Left  Join']), '  left join').correct).toBe(true)
    expect(checkShort(short('regex', ['^b+$']), 'BBB').correct).toBe(true)
    expect(checkShort(short('regex', ['(']), 'x').correct).toBe(false)
    expect(checkShort(short('ci', ['']), '').correct).toBe(false)
  })
  it('N1-T1: checkShort exact treats a line break in the answer as a space', () => {
    const item = short('exact', ['Foo bar'])
    expect(checkShort(item, 'Foo\nbar').correct).toBe(true)
    expect(checkShort(item, 'Foo \n\n bar').correct).toBe(true)
    expect(checkShort(item, 'foo\nbar').correct).toBe(false)
  })
  it('N1-T2: checkShort regex treats a line break in the answer as a space', () => {
    const item = short('regex', ['^left.*join$'])
    expect(checkShort(item, 'left outer\njoin').correct).toBe(true)
    expect(checkShort(item, '\nleft join\n').correct).toBe(true)
  })
  it('N1-T3: checkShort matches accepted text that contains a line break as typed', () => {
    expect(checkShort(short('exact', ['a\nb']), 'a\nb').correct).toBe(true)
    expect(checkShort(short('regex', ['a\\nb']), 'a\nb').correct).toBe(true)
  })
  it('order needs exact sequence', () => {
    const o: OrderItem = { ...base, type: 'order', blocks: ['a', 'b', 'c'] }
    expect(checkOrder(o, ['a', 'b', 'c']).correct).toBe(true)
    expect(checkOrder(o, ['a', 'c', 'b']).correct).toBe(false)
    expect(checkOrder(o, ['a', 'b']).correct).toBe(false)
  })
  it('cloze reports per blank, case-insensitive', () => {
    const c: ClozeItem = {
      ...base,
      type: 'cloze',
      text: '{{0}} {{1}}',
      blanks: ['SELECT', 'from'],
      bank: [],
    }
    expect(checkCloze(c, ['select', 'x'])).toEqual({ correct: false, detail: [true, false] })
    expect(checkCloze(c, ['Select', ' FROM ']).correct).toBe(true)
    expect(checkCloze(c, []).detail).toEqual([false, false])
  })
})
