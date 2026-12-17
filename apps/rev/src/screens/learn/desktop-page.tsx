/**
 * The Review Web page frame for the main column: a header band (title and subtitle over a bottom
 * border) and the scrolling content under it, 40 px side padding. Used by the desktop Learn
 * overview, reader and Long answers.
 */
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { space } from '@/theme/tokens'

type Props = {
  title: string
  subtitle?: string | null
  /** Above the title, e.g. a breadcrumb. */
  eyebrow?: ReactNode
  /** Right of the title, e.g. actions. */
  actions?: ReactNode
  children: ReactNode
}

const PAD = 40
const MAX = 1040

export function DesktopPage({ title, subtitle, eyebrow, actions, children }: Props) {
  const { colors } = useTheme()
  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.bgSurface }]}
      contentContainerStyle={styles.scroll}
    >
      <View style={[styles.header, { borderBottomColor: colors.borderDefault }]}>
        <View style={styles.inner}>
          {eyebrow}
          <View style={styles.titleRow}>
            <Text variant="h2" style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {actions}
          </View>
          {!!subtitle && (
            <Text variant="bodyLg" color="textSecondary">
              {subtitle}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.content}>
        <View style={[styles.inner, styles.gap]}>{children}</View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1 },
  header: {
    borderBottomWidth: 1,
    paddingTop: 32,
    paddingBottom: space[24],
    paddingHorizontal: PAD,
  },
  inner: { width: '100%', maxWidth: MAX, gap: space[8] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  title: { flex: 1 },
  content: { paddingTop: space[24], paddingBottom: PAD, paddingHorizontal: PAD },
  gap: { gap: space[24] },
})
