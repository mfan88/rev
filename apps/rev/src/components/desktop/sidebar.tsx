import { type Href, useGlobalSearchParams, usePathname, useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { loadIndex } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { lookOf, spacedCode } from '@/screens/home/courses'
import { radius, space, tones } from '@/theme/tokens'
import { Icon, type IconName } from '../icon'
import { Text } from '../text'
import { useShell } from './shell-state'
import { tooltip } from './tooltip'

/** The sidebar's width when open. */
export const SIDEBAR_WIDTH = 256
/** Its width when collapsed to an icon rail. */
export const RAIL_WIDTH = 60

type Item = { label: string; icon: IconName; href: string; exact?: boolean }

/**
 * Desktop sidebar: the wordmark on top, search, navigation and the course list, and the
 * collapse toggle in the footer. With `rail` it folds to a 60-px column
 * of icons (course rows become a color dot over the course number), each with a hover tooltip.
 */
export function Sidebar({ rail = false }: { rail?: boolean }) {
  const { colors } = useTheme()
  const router = useRouter()
  const pathname = usePathname()
  const { code } = useGlobalSearchParams<{ code?: string }>()
  const client = useClient()
  const { toggleSidebar } = useShell()
  const courses = useRequest((_signal) => loadIndex(client), [client])

  const base = code ? `/course/${code}` : ''
  const items: Item[] = [
    ...(code
      ? [
          { label: 'Overview', icon: 'house', href: base, exact: true } as Item,
          { label: 'Practice', icon: 'list-checks', href: `${base}/practice` } as Item,
          { label: 'Mock exams', icon: 'timer', href: `${base}/exam` } as Item,
          { label: 'Long answers', icon: 'book-open-text', href: `${base}/long-answers` } as Item,
          { label: 'Flashcards', icon: 'cards', href: `${base}/cards` } as Item,
          { label: 'All courses', icon: 'books', href: '/' } as Item,
        ]
      : [{ label: 'Home', icon: 'house', href: '/', exact: true } as Item]),
    { label: 'Grades', icon: 'percent', href: '/grades' },
    { label: 'Pack jobs', icon: 'clock', href: '/jobs' },
    { label: 'Settings', icon: 'gear', href: '/settings' },
  ]
  const active = (i: Item) =>
    i.exact || i.href === '/' ? pathname === i.href : pathname.startsWith(i.href)

  return (
    <View
      style={[
        rail ? styles.rail : styles.root,
        { backgroundColor: colors.bgCanvas, borderRightColor: colors.borderDefault },
      ]}
    >
      <View style={styles.brand}>
        <Text variant="wordmark" style={rail ? styles.wordmarkRail : styles.wordmark}>
          rev
        </Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, rail && styles.railContent]}
      >
        <Pressable
          ref={tooltip('Search notes (⌘K)')}
          accessibilityRole="search"
          accessibilityLabel="Search notes"
          onPress={() => router.navigate('/search')}
          style={[
            rail ? styles.railButton : styles.field,
            rail && styles.railSearch,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
          ]}
        >
          <Icon name="magnifying-glass" size={16} color="textMuted" />
          {!rail && (
            <Text variant="bodyMd" color="textMuted" style={styles.title}>
              Search notes…
            </Text>
          )}
          {!rail && (
            <Text variant="labelSm" color="textMuted">
              ⌘K
            </Text>
          )}
        </Pressable>

        {items.map((i) => {
          const on = active(i)
          return (
            <Pressable
              key={i.label}
              ref={rail ? tooltip(i.label) : undefined}
              accessibilityRole="link"
              accessibilityLabel={i.label}
              accessibilityState={{ selected: on }}
              onPress={() => router.navigate(i.href as Href)}
              style={({ pressed }) => [
                rail ? styles.railButton : [styles.row, styles.nav],
                (on || pressed) && { backgroundColor: on ? colors.bgSelected : colors.bgSubtle },
              ]}
            >
              <Icon name={i.icon} size={18} color={on ? 'textPrimary' : 'textSecondary'} />
              {!rail && (
                <Text variant="bodyMd" color={on ? 'textPrimary' : 'textSecondary'}>
                  {i.label}
                </Text>
              )}
            </Pressable>
          )
        })}

        {rail ? (
          <View style={[styles.railDivider, { backgroundColor: colors.borderDefault }]} />
        ) : (
          <Text variant="labelXs" color="textMuted" style={styles.heading}>
            COURSES
          </Text>
        )}
        {courses.data?.courses.map((c) => {
          const on = c.code === code
          return (
            <Pressable
              key={c.code}
              ref={rail ? tooltip(`${spacedCode(c.code)} · ${c.title}`) : undefined}
              accessibilityRole="link"
              accessibilityLabel={`${spacedCode(c.code)} ${c.title}`}
              accessibilityState={{ selected: on }}
              onPress={() => router.navigate(`/course/${c.code}` as Href)}
              style={({ pressed }) => [
                rail ? styles.railCourse : [styles.row, styles.course],
                (on || pressed) && { backgroundColor: on ? colors.bgSelected : colors.bgSubtle },
              ]}
            >
              <View
                style={[
                  rail ? styles.railDot : styles.dot,
                  { backgroundColor: colors[tones[lookOf(c).tone].solid] },
                ]}
              />
              {rail ? (
                <Text variant="codeSm" color={on ? 'textPrimary' : 'textSecondary'}>
                  {c.code.replace(/^[A-Z]+/, '')}
                </Text>
              ) : (
                <Text variant="codeSm">{spacedCode(c.code)}</Text>
              )}
              {!rail && (
                <Text variant="bodySm" color="textMuted" numberOfLines={1} style={styles.title}>
                  {c.title}
                </Text>
              )}
            </Pressable>
          )
        })}
      </ScrollView>
      <View
        style={[styles.footer, rail && styles.footerRail, { borderTopColor: colors.borderDefault }]}
      >
        <Pressable
          ref={tooltip(rail ? 'Expand sidebar' : 'Collapse sidebar')}
          accessibilityRole="button"
          accessibilityLabel={rail ? 'Expand sidebar' : 'Collapse sidebar'}
          accessibilityState={{ expanded: !rail }}
          onPress={toggleSidebar}
          style={({ pressed }) => [
            styles.railButton,
            pressed && { backgroundColor: colors.bgSubtle },
          ]}
        >
          <Icon name="sidebar-simple" size={20} color="textSecondary" />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { width: SIDEBAR_WIDTH, flexGrow: 0, borderRightWidth: 1 },
  scroll: { flex: 1 },
  brand: { height: 52, alignItems: 'center', justifyContent: 'center' },
  wordmark: { fontSize: 22, lineHeight: 26 },
  wordmarkRail: { fontSize: 18, lineHeight: 22 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: space[12],
    borderTopWidth: 1,
  },
  footerRail: { justifyContent: 'center', paddingHorizontal: 0 },
  content: { padding: space[12], gap: space[4] },
  field: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[12],
    borderWidth: 1,
    borderRadius: radius.md,
    marginBottom: space[8],
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[12] },
  nav: { height: 36, gap: space[12], borderRadius: radius.md },
  heading: { marginTop: 20, marginBottom: space[4], paddingHorizontal: space[12] },
  course: { height: 32, gap: 10, borderRadius: radius.md },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  title: { flex: 1 },
  rail: { width: RAIL_WIDTH, flexGrow: 0, borderRightWidth: 1 },
  railContent: { alignItems: 'center', paddingHorizontal: 0 },
  railButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  railSearch: { borderWidth: 1, marginBottom: space[8] },
  railDivider: { width: 24, height: 1, marginVertical: space[12] },
  railCourse: {
    width: 44,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: radius.md,
  },
  railDot: { width: 6, height: 6, borderRadius: radius.full },
})
