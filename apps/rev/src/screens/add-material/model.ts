/**
 * Add material: material types, file checks and the dialog's file list. Pure functions, tested
 * in model.test.ts. The server repeats every check (`apps/server/src/uploads.ts`).
 */
import type { UploadType } from '@review/api'

export const TYPES: { id: UploadType; label: string }[] = [
  { id: 'outline', label: 'Outline / General info' },
  { id: 'lecture', label: 'Lecture' },
  { id: 'handout', label: 'Handout' },
  { id: 'assignment', label: 'Assignment' },
  { id: 'project', label: 'Project' },
]

export const EXTENSIONS = ['pdf', 'pptx', 'docx', 'md', 'markdown'] as const
/** For the file picker's `accept`. */
export const ACCEPT = EXTENSIONS.map((e) => `.${e}`).join(',')
export const MAX_FILE = 50 * 1024 * 1024
export const HINT = 'PDF, PPTX, DOCX or Markdown · up to 50 MB each'

export type Status = 'ready' | 'uploading' | 'added' | 'error'
export type Entry = {
  key: string
  name: string
  size: number
  file: File
  status: Status
  /** Why the file was refused, shown in place of the status. */
  error?: string
}

export const extensionOf = (name: string) =>
  name.includes('.') ? (name.split('.').pop()?.toLowerCase() ?? '') : ''

/** Why a file cannot be added, or undefined when it can. */
export function problemWith(name: string, size: number): string | undefined {
  if (!(EXTENSIONS as readonly string[]).includes(extensionOf(name)))
    return 'Only PDF, PPTX, DOCX or Markdown'
  if (size === 0) return 'This file is empty'
  if (size > MAX_FILE) return 'Over 50 MB'
  return undefined
}

/** 2_516_582 → "2.4 MB"; under 1 MB in KB. */
export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Appends new files, skipping one already in the list (same name and size). */
export function addFiles(list: Entry[], files: File[]): Entry[] {
  const seen = new Set(list.map((e) => e.key))
  const next = [...list]
  for (const file of files) {
    const key = `${file.name}:${file.size}`
    if (seen.has(key)) continue
    seen.add(key)
    const error = problemWith(file.name, file.size)
    next.push({
      key,
      name: file.name,
      size: file.size,
      file,
      status: error ? 'error' : 'ready',
      error,
    })
  }
  return next
}

/** Files still to send: new ones and ones the server refused for a reason that may pass now. */
export const toSend = (list: Entry[]) =>
  list.filter((e) => e.status === 'ready' || (e.status === 'error' && !problemWith(e.name, e.size)))

/** "2.4 MB · Ready", "Uploading…", "Added", or the error. */
export function statusLine(e: Entry): string {
  if (e.status === 'error') return e.error ?? 'Could not add this file'
  const label = { ready: 'Ready', uploading: 'Uploading…', added: 'Added' }[e.status]
  return `${formatSize(e.size)} · ${label}`
}

/** Footer text: "2 files · Lecture · SE 3309". */
export function summary(count: number, type: UploadType, course?: string): string {
  const label = TYPES.find((t) => t.id === type)?.label ?? type
  const parts = [`${count} ${count === 1 ? 'file' : 'files'}`, label]
  if (course) parts.push(course)
  return parts.join(' · ')
}
