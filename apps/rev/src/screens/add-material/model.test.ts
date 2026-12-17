import { expect, it } from 'vitest'
import { addFiles, type Entry, formatSize, problemWith, statusLine, summary, toSend } from './model'

const file = (name: string, size: number) => ({ name, size }) as unknown as File

it('accepts PDF, PPTX, DOCX and Markdown up to 50 MB', () => {
  expect(problemWith('unit13.PDF', 10)).toBeUndefined()
  expect(problemWith('notes.md', 10)).toBeUndefined()
  expect(problemWith('photo.png', 10)).toBe('Only PDF, PPTX, DOCX or Markdown')
  expect(problemWith('README', 10)).toBe('Only PDF, PPTX, DOCX or Markdown')
  expect(problemWith('empty.pdf', 0)).toBe('This file is empty')
  expect(problemWith('big.pdf', 50 * 1024 * 1024 + 1)).toBe('Over 50 MB')
})

it('formats sizes like the design', () => {
  expect(formatSize(2.4 * 1024 * 1024)).toBe('2.4 MB')
  expect(formatSize(300)).toBe('1 KB')
  expect(formatSize(80 * 1024)).toBe('80 KB')
})

it('adds files once and marks refused ones', () => {
  let list: Entry[] = addFiles([], [file('a.pdf', 5), file('b.png', 5)])
  list = addFiles(list, [file('a.pdf', 5), file('c.docx', 7)])
  expect(list.map((e) => [e.name, e.status])).toEqual([
    ['a.pdf', 'ready'],
    ['b.png', 'error'],
    ['c.docx', 'ready'],
  ])
  expect(statusLine(list[1] as Entry)).toBe('Only PDF, PPTX, DOCX or Markdown')
  expect(toSend(list).map((e) => e.name)).toEqual(['a.pdf', 'c.docx'])
})

it('retries a file the server refused but never a bad kind', () => {
  const list: Entry[] = addFiles([], [file('a.pdf', 5), file('b.png', 5)]).map((e) =>
    e.name === 'a.pdf' ? { ...e, status: 'error', error: 'Server unavailable' } : e,
  )
  expect(toSend(list).map((e) => e.name)).toEqual(['a.pdf'])
})

it('summarizes the footer', () => {
  expect(summary(2, 'lecture', 'SE 3309')).toBe('2 files · Lecture · SE 3309')
  expect(summary(1, 'outline')).toBe('1 file · Outline / General info')
})
