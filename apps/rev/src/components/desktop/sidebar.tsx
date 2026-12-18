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

/** The sidebar's width when open. */
export const SIDEBAR_WIDTH = 256

type Item = { label: string; icon: IconName; href: string; exact?: boolean }

/** Desktop sidebar: search, add material, navigation and the course list. */
export function Sidebar() {
  const { colors } = useTheme()
  const router = useRouter()
  const pathname = usePathname()
  const { code } = useGlobalSearchParams<{ code?: string }>()
  const client = useClient()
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
    <ScrollView
      style={[
        styles.root,
        { backgroundColor: colors.bgCanvas, borderRightColor: colors.borderDefault },
      ]}
      contentContainerStyle={styles.content}
    >
      <Pressable
        accessibilityRole="search"
        accessibilityLabel="Search notes"
        onPress={() => router.navigate('/search')}
        style={[
          styles.field,
          { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
        ]}
      >
        <Icon name="magnifying-glass" size={16} color="textMuted" />
        <Text variant="bodyMd" color="textMuted">
          Search notes…
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate('/add-material' as Href)}
        style={({ pressed }) => [
          styles.add,
          {
            backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
            borderColor: colors.borderStrong,
          },
        ]}
      >
        <Icon name="upload-simple" size={16} />
        <Text variant="labelMd">Add material</Text>
      </Pressable>

      {items.map((i) => {
        const on = active(i)
        return (
          <Pressable
            key={i.label}
            accessibilityRole="link"
            accessibilityState={{ selected: on }}
            onPress={() => router.navigate(i.href as Href)}
            style={({ pressed }) => [
              styles.row,
              styles.nav,
              (on || pressed) && { backgroundColor: on ? colors.bgSelected : colors.bgSubtle },
            ]}
          >
            <Icon name={i.icon} size={18} color={on ? 'textPrimary' : 'textSecondary'} />
            <Text variant="bodyMd" color={on ? 'textPrimary' : 'textSecondary'}>
              {i.label}
            </Text>
          </Pressable>
        )
      })}

      <Text variant="labelXs" color="textMuted" style={styles.heading}>
        COURSES
      </Text>
      {courses.data?.courses.map((c) => {
        const on = c.code === code
        return (
          <Pressable
            key={c.code}
            accessibilityRole="link"
            accessibilityState={{ selected: on }}
            onPress={() => router.navigate(`/course/${c.code}` as Href)}
            style={({ pressed }) => [
              styles.row,
              styles.course,
              (on || pressed) && { backgroundColor: on ? colors.bgSelected : colors.bgSubtle },
            ]}
          >
            <View style={[styles.dot, { backgroundColor: colors[tones[lookOf(c).tone].solid] }]} />
            <Text variant="codeSm">{spacedCode(c.code)}</Text>
            <Text variant="bodySm" color="textMuted" numberOfLines={1} style={styles.title}>
              {c.title}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  root: { width: SIDEBAR_WIDTH, flexGrow: 0, borderRightWidth: 1 },
  content: { padding: space[12], gap: space[4] },
  field: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[12],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  add: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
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
})
