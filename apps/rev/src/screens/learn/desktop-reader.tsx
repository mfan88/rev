/**
 * The desktop Learn reader: one page of the course notes in the Review Web page frame, opened
 * from a row of the course overview (`/course/[code]?section=`). A breadcrumb goes back to the
 * overview, the Sections button opens the section tree, and the pager walks the pages.
 */
import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { Html, Icon, SuggestionChip, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { DesktopPage } from './desktop-page'
import { Pager } from './pager'
import { SectionPicker } from './section-picker'
import { SUGGESTIONS, useLearnPage } from './use-learn-page'

export function DesktopReader({ code, section }: { code: string; section: string }) {
  const { colors } = useTheme()
  const [picking, setPicking] = useState(false)
  const {
    manifest,
    m,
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
  } = useLearnPage(code, section)

  const position = idx >= 0 ? `Page ${idx + 1} of ${flat.length}` : undefined
  const subtitle = [position, ...(meta ?? [])].filter(Boolean).join(' · ')

  return (
    <DesktopPage
      title={page?.title ?? (m ? 'Page not found' : '')}
      subtitle={subtitle}
      eyebrow={
        <View style={styles.crumbs}>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.setParams({ section: undefined })}
          >
            <Text variant="labelSm" color="textLink">
              Overview
            </Text>
          </Pressable>
          {parent && parent.id !== page?.id && (
            <>
              <Icon name="caret-right" size={12} color="textMuted" />
              <Text variant="labelSm" color="textMuted" numberOfLines={1}>
                {parent.title}
              </Text>
            </>
          )}
        </View>
      }
      actions={
        m && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setPicking(true)}
            style={({ pressed }) => [
              styles.button,
              {
                borderColor: colors.borderStrong,
                backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
              },
            ]}
          >
            <Icon name="list-checks" size={16} />
            <Text variant="labelMd">Sections</Text>
          </Pressable>
        )
      }
    >
      {manifest.error && <Text color="dangerDefault">{manifest.error.message}</Text>}
      {(doc.loading || manifest.loading) && !doc.data && <ActivityIndicator />}
      {doc.error && <Text color="dangerDefault">{doc.error.message}</Text>}
      {doc.data && (
        <View style={styles.doc}>
          <Html key={section} html={doc.data} onLink={onLink} />
        </View>
      )}
      {doc.data && (
        <>
          {!!counts?.longAnswers && (
            <Pressable accessibilityRole="link" onPress={openLongAnswers} style={styles.crumbs}>
              <Icon name="book-open-text" size={16} color="textLink" />
              <Text variant="labelMd" color="textLink">
                See the long answers for this page
              </Text>
            </Pressable>
          )}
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
          current={section}
          onClose={() => setPicking(false)}
          onPick={(id) => {
            setPicking(false)
            go(id)
          }}
        />
      )}
    </DesktopPage>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  crumbs: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: space[8],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  doc: { maxWidth: 760 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  pager: { flexDirection: 'row', gap: space[12], maxWidth: 760 },
})
