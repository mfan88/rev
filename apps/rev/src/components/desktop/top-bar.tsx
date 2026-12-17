import { type Href, useGlobalSearchParams, usePathname, useRouter } from 'expo-router'
import { Pressable, StyleSheet, View, type ViewProps } from 'react-native'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { spacedCode } from '@/screens/home/courses'
import { radius, space } from '@/theme/tokens'
import { Icon } from '../icon'
import { SegmentedControl } from '../segmented-control'
import { Text } from '../text'
import { useShell } from './shell-state'

type Mode = 'study' | 'practice' | 'exam'

const MODES = [
  { value: 'study', label: 'Study' },
  { value: 'practice', label: 'Practice' },
  { value: 'exam', label: 'Exam' },
] as const

const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

// react-native-web renders `dataSet` as data-* attributes; the RN types do not know it.
const dragRegion = { dataSet: { tauriDragRegion: '' } } as unknown as ViewProps

/** Desktop top bar: wordmark, course, assistant toggle, mode switch and the mock exam button. */
export function TopBar() {
  const { colors } = useTheme()
  const router = useRouter()
  const pathname = usePathname()
  const { code } = useGlobalSearchParams<{ code?: string }>()
  const { full } = useLayout()
  const { assistantOpen, toggleAssistant } = useShell()

  const base = code ? `/course/${code}` : ''
  const mode: Mode = pathname.startsWith(`${base}/exam`)
    ? 'exam'
    : pathname.startsWith(`${base}/practice`) || pathname.startsWith(`${base}/cards`)
      ? 'practice'
      : 'study'
  const go = (m: Mode) => router.navigate((m === 'study' ? base : `${base}/${m}`) as Href)

  const panel = full && assistantOpen
  return (
    <View
      {...dragRegion}
      style={[
        styles.root,
        { backgroundColor: colors.bgCanvas, borderBottomColor: colors.borderDefault },
      ]}
    >
      <View style={[styles.left, panel && { width: 340 }, inTauri && { paddingLeft: 72 }]}>
        <Text variant="wordmark" style={styles.wordmark}>
          rev
        </Text>
        {code && <Text variant="bodyMdStrong">{spacedCode(code)}</Text>}
        {full && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle assistant"
            onPress={toggleAssistant}
            style={({ pressed }) => [
              styles.toggle,
              pressed && { backgroundColor: colors.bgSubtle },
            ]}
          >
            <Icon name="sidebar-simple" size={20} color="textSecondary" />
          </Pressable>
        )}
      </View>
      <View style={styles.middle}>
        {code && (
          <View style={styles.modes}>
            <SegmentedControl options={MODES} value={mode} onChange={go} />
          </View>
        )}
      </View>
      <View style={styles.right}>
        {code && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate(`/course/${code}/exam/mock` as Href)}
            style={({ pressed }) => [
              styles.mock,
              { backgroundColor: pressed ? colors.brandPrimaryHover : colors.brandPrimary },
            ]}
          >
            <Icon name="timer" size={16} color="textOnBrand" />
            <Text variant="labelMd" color="textOnBrand">
              Start mock exam
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { height: 56, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space[16],
    gap: space[12],
  },
  wordmark: { fontSize: 22, lineHeight: 26 },
  toggle: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  middle: { flex: 1, paddingLeft: space[12] },
  modes: { width: 288 },
  right: { paddingRight: space[16] },
  mock: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: 14,
    borderRadius: radius.md,
  },
})
