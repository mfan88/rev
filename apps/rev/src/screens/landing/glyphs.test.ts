import { expect, it } from 'vitest'
import { bitmap, decode, decodeMs, fit } from './glyphs'

const drawable = (ch: string) => bitmap(ch).some((row) => row.some(Boolean))

it('can draw every character the headlines use', () => {
  const texts = ["WHAT'S NEXT, MARCUS?", 'FINAL TODAY', 'FINAL TOMORROW', 'PAIR THIS MAC']
  const used = new Set([...texts.join(''), ...'FINAL IN 0123456789 DAYS', ...'rev'])
  used.delete(' ')
  expect([...used].filter((ch) => !drawable(ch))).toEqual([])
})

it('breaks lines to get the largest letters that fit', () => {
  expect(fit('PAIR THIS MAC', 1200, 100, 40).lines).toHaveLength(1)
  const tall = fit('PAIR THIS MAC', 300, 400, 40)
  expect(tall.lines).toHaveLength(2)
  expect(tall.height * tall.cell).toBeLessThanOrEqual(400)
})

it('decodes to the exact text, keeping its shape on the way', () => {
  const text = "WHAT'S NEXT, MARCUS?"
  expect(decode(text, decodeMs(text))).toBe(text)
  expect(decode(text, 0)).not.toBe(text)
  expect(
    decode(text, 0)
      .split(' ')
      .map((w) => w.length),
  ).toEqual([6, 5, 7])
})
