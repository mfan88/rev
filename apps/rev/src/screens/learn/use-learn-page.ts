/**
 * The data and actions behind one Learn page, shared by the iPhone screen and the desktop
 * reader: the manifest, the page and its neighbours, the doc HTML, the question counts, and
 * navigation (pages, in-doc links, the tutor).
 */
import type { Exam } from '@review/schema'
import { router } from 'expo-router'
import { useMemo } from 'react'
import { Linking } from 'react-native'
import { liveItems, loadDeck, loadDoc, loadExam, loadManifest } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { parseDocLink } from './links'
import { countsFor, findSection, leaves, parentOf } from './sections'

/** `last` (iPhone only) is the section last read, used when `section` is not given. */
export function useLearnPage(
  code: string,
  section: string | undefined,
  last?: { ready: boolean; id?: string },
) {
  const client = useClient()
  const manifest = useRequest(() => loadManifest(client, code), [client, code])
  const m = manifest.data
  const flat = useMemo(() => (m ? leaves(m.sections) : []), [m])
  const sec =
    section ?? (last?.ready ? (flat.find((s) => s.id === last.id) ?? flat[0])?.id : undefined)
  const idx = flat.findIndex((s) => s.id === sec)
  const page = flat[idx] ?? (m && sec ? findSection(m.sections, sec) : undefined)
  const prev = idx > 0 ? flat[idx - 1] : undefined
  const next = idx >= 0 ? flat[idx + 1] : undefined
  const parent = m && sec ? parentOf(m.sections, sec) : undefined

  const doc = useRequest(
    async () => (sec ? loadDoc(client, code, sec) : undefined),
    [client, code, sec],
  )
  // Practice and exam items, for the "N questions · M long answers" line.
  const related = useRequest(async () => {
    if (!m) return undefined
    const [practice, exams] = await Promise.all([
      m.has.practice ? loadDeck(client, code, 'practice').then(liveItems) : [],
      Promise.all(m.exams.map((e) => loadExam(client, code, e.id).catch(() => undefined))),
    ])
    return { practice, exams: exams.filter((e): e is Exam => !!e) }
  }, [client, code, m])
  const counts =
    related.data && sec ? countsFor(sec, related.data.practice, related.data.exams) : undefined
  const meta =
    counts &&
    [
      counts.questions && `${counts.questions} question${counts.questions === 1 ? '' : 's'}`,
      counts.longAnswers &&
        `${counts.longAnswers} long answer${counts.longAnswers === 1 ? '' : 's'}`,
    ].filter((x): x is string => !!x)

  const go = (id: string) => router.setParams({ section: id })
  const ask = (q: string) =>
    router.push({
      pathname: '/tutor',
      params: { course: code, ...(page && { section: page.id }), q },
    })
  const onLink = (href: string) => {
    const l = parseDocLink(href, code)
    if (l.kind === 'external') void Linking.openURL(l.url)
    else if (l.kind === 'section' && l.code === code) go(l.section)
    else if (l.kind === 'section')
      router.push({ pathname: '/course/[code]', params: { code: l.code, section: l.section } })
    else if (l.kind === 'mock')
      router.push({ pathname: '/course/[code]/exam/[id]', params: { code: l.code, id: l.exam } })
  }
  const openLongAnswers = () =>
    router.push({ pathname: '/course/[code]/long-answers', params: { code } })

  return {
    manifest,
    m,
    sec,
    flat,
    idx,
    page,
    prev,
    next,
    parent,
    doc,
    counts,
    meta,
    go,
    ask,
    onLink,
    openLongAnswers,
  }
}

export const SUGGESTIONS = [
  'Explain this more simply',
  'Quiz me on this section',
  'Give me a worked example',
]
