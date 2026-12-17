/**
 * 02 · Course · Learn (Figma 10:98): one section of the course doc at a time. A sheet picks the
 * section, links inside the doc move between sections, and the composer asks the tutor about it.
 * Without `?section=` it reopens the section last read in this course, else the first.
 */
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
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
import { useKeyboardInset } from '@/hooks/use-keyboard-inset'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { lookOf, spacedCode } from '@/screens/home/courses'
import { radius, space } from '@/theme/tokens'
import { CourseMode } from './course-mode'
import { DesktopOverview } from './desktop-overview'
import { DesktopReader } from './desktop-reader'
import { Pager } from './pager'
import { SectionPicker } from './section-picker'
import { useLastSection } from './use-last-section'
import { SUGGESTIONS, useLearnPage } from './use-learn-page'

/**
 * On a wide window (Mac app, desktop web) `/course/[code]` is the course overview, and with
 * `?section=` the desktop reader. Elsewhere it is the iPhone Learn screen.
 */
export function Learn(props: { code: string; section?: string }) {
  const { wide } = useLayout()
  if (!wide) return <PhoneLearn {...props} />
  return props.section ? (
    <DesktopReader {...props} section={props.section} />
  ) : (
    <DesktopOverview code={props.code} />
  )
}

function PhoneLearn({ code, section }: { code: string; section?: string }) {
  const { colors } = useTheme()
  const [picking, setPicking] = useState(false)
  // The composer rides on top of the iOS keyboard while it is open and drops back when it closes.
  const keyboard = useKeyboardInset()
  const last = useLastSection(code)
  const {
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
  } = useLearnPage(code, section, last)

  useEffect(() => {
    if (page) last.remember(page.id)
  }, [page, last.remember])

  const look = lookOf({ code, title: m?.title ?? code })

  return (
    <View style={[styles.flex, { paddingBottom: keyboard }]}>
      <Screen
        // The keyboard covers the home-indicator strip, so drop that inset while it is open.
        edges={keyboard ? ['top'] : ['top', 'bottom']}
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
              <Pressable accessibilityRole="link" onPress={openLongAnswers}>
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
    </View>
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
})
