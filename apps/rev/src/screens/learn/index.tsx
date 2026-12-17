/**
 * 02 · Course · Learn (Figma 10:98): one section of the course doc at a time. A sheet picks the
 * section, links inside the doc move between sections, and the composer asks the tutor about it.
 * Without `?section=` it reopens the section last read in this course, else the first.
 */
import type { Exam } from '@review/schema'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native'
import {
  Badge,
  ChatComposer,
  Html,
  Icon,
  IconButton,
  NavHeader,
  Screen,
  SuggestionChip,
  Text,
} from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { liveItems, loadDeck, loadDoc, loadExam, loadManifest } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { lookOf, spacedCode } from '@/screens/home/courses'
import { radius, space } from '@/theme/tokens'
import { CourseMode } from './course-mode'
import { parseDocLink } from './links'
import { SectionPicker } from './section-picker'
import { countsFor, findSection, leaves, parentOf } from './sections'
import { useLastSection } from './use-last-section'

const SUGGESTIONS = [
  'Explain this more simply',
  'Quiz me on this section',
  'Give me a worked example',
]

export function Learn({ code, section }: { code: string; section?: string }) {
  const client = useClient()
  const { colors } = useTheme()
  const [picking, setPicking] = useState(false)
  const last = useLastSection(code)
  const manifest = useRequest(() => loadManifest(client, code), [client, code])
  const m = manifest.data
  const flat = useMemo(() => (m ? leaves(m.sections) : []), [m])
  const sec =
    section ?? (last.ready ? (flat.find((s) => s.id === last.id) ?? flat[0])?.id : undefined)
  const idx = flat.findIndex((s) => s.id === sec)
  const page = flat[idx] ?? (m && sec ? findSection(m.sections, sec) : undefined)
  const prev = idx > 0 ? flat[idx - 1] : undefined
  const next = idx >= 0 ? flat[idx + 1] : undefined
  const parent = m && sec ? parentOf(m.sections, sec) : undefined

  useEffect(() => {
    if (page) last.remember(page.id)
  }, [page, last.remember])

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

  const look = lookOf({ code, title: m?.title ?? code })
  const meta =
    counts &&
    [
      counts.questions && `${counts.questions} question${counts.questions === 1 ? '' : 's'}`,
      counts.longAnswers &&
        `${counts.longAnswers} long answer${counts.longAnswers === 1 ? '' : 's'}`,
    ].filter(Boolean)

  return (
    <Screen
      header={
        <>
          <NavHeader
            title={`${spacedCode(code)} · ${look.short}`}
            right={
              <IconButton icon="list-checks" label="Sections" onPress={() => setPicking(true)} />
            }
          />
          <CourseMode code={code} mode="learn" />
        </>
      }
      footer={<ChatComposer placeholder="Ask about this section" onSend={ask} />}
      contentStyle={styles.content}
    >
      {manifest.error && <Text color="dangerDefault">{manifest.error.message}</Text>}
      {page && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose a section"
          onPress={() => setPicking(true)}
          style={[styles.picker, { backgroundColor: colors.bgSubtle }]}
        >
          <Text variant="labelMd" numberOfLines={1} style={styles.flex}>
            {page.title}
          </Text>
          <Text variant="labelSm" color="textMuted">
            {idx >= 0 ? `${idx + 1} of ${flat.length}` : `${flat.length} sections`}
          </Text>
          <Icon name="caret-right" size={16} color="textMuted" />
        </Pressable>
      )}
      {page && (
        <View style={styles.meta}>
          {parent && parent.id !== page.id && <Badge label={parent.title} tone="brand" />}
          {!!meta?.length && (
            <Text variant="labelSm" color="textMuted">
              {meta.join(' · ')}
            </Text>
          )}
          {!!counts?.longAnswers && (
            <Pressable
              accessibilityRole="link"
              onPress={() =>
                router.push({ pathname: '/course/[code]/long-answers', params: { code } })
              }
            >
              <Text variant="labelSm" color="textLink">
                See them
              </Text>
            </Pressable>
          )}
        </View>
      )}
      {(doc.loading || manifest.loading || !last.ready) && !doc.data && <ActivityIndicator />}
      {doc.error && <Text color="dangerDefault">{doc.error.message}</Text>}
      {doc.data && <Html key={sec} html={doc.data} onLink={onLink} />}
      {doc.data && (
        <>
          <Text variant="labelXs" color="textMuted" style={styles.label}>
            SUGGESTED ACTIONS
          </Text>
          <View style={styles.chips}>
            {SUGGESTIONS.map((s) => (
              <SuggestionChip key={s} label={s} onPress={() => ask(s)} />
            ))}
          </View>
          <View style={styles.pager}>
            {prev ? (
              <Pager label={prev.title} dir="prev" onPress={() => go(prev.id)} />
            ) : (
              <View style={styles.flex} />
            )}
            {next ? (
              <Pager label={next.title} dir="next" onPress={() => go(next.id)} />
            ) : (
              <View style={styles.flex} />
            )}
          </View>
        </>
      )}
      {m && (
        <SectionPicker
          open={picking}
          sections={m.sections}
          current={sec}
          onClose={() => setPicking(false)}
          onPick={(id) => {
            setPicking(false)
            go(id)
          }}
        />
      )}
    </Screen>
  )
}

function Pager({
  label,
  dir,
  onPress,
}: {
  label: string
  dir: 'prev' | 'next'
  onPress: () => void
}) {
  const { colors } = useTheme()
  const next = dir === 'next'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${next ? 'Next' : 'Previous'}: ${label}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pagerBtn,
        { borderColor: colors.borderDefault },
        next && styles.pagerNext,
        pressed && { backgroundColor: colors.bgSubtle },
      ]}
    >
      <Text variant="labelXs" color="textMuted">
        {next ? 'NEXT' : 'PREVIOUS'}
      </Text>
      <Text variant="labelMd" numberOfLines={2} style={next && styles.right}>
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[20],
    paddingTop: space[12],
    paddingBottom: space[24],
    gap: space[12],
  },
  flex: { flex: 1 },
  picker: {
    height: 44,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[12],
  },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[8] },
  label: { paddingTop: space[8] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  pager: { flexDirection: 'row', gap: space[12], paddingTop: space[8] },
  pagerBtn: { flex: 1, borderWidth: 1, borderRadius: radius.lg, padding: space[12], gap: 2 },
  pagerNext: { alignItems: 'flex-end' },
  right: { textAlign: 'right' },
})
