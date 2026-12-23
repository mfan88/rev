import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Platform,
  Pressable,
  type PressableStateCallbackType,
  StyleSheet,
  View,
  type ViewProps,
} from 'react-native'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { CardRing } from './card-ring'
import { LAUNCH_MS } from './ring'
import { useReducedMotion } from './use-reduced-motion'

// react-native-web renders `dataSet` as data-* attributes; the RN types do not know it.
const dragRegion = { dataSet: { tauriDragRegion: '' } } as unknown as ViewProps

/** The build date as "December 17, 2026", or null when unset or not a date. */
function buildDate(): string | null {
  const raw = process.env.EXPO_PUBLIC_BUILD_DATE
  if (!raw) return null
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' })
}

/**
 * Leaves the landing once: at once with Reduce Motion, else when the cards have flown past. The
 * timer decides, not the animation, so a stalled animation cannot keep anyone here.
 */
function useEnter(onEnter: () => void, reducedMotion: boolean) {
  const [launching, setLaunching] = useState(false)
  const started = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef(onEnter)
  latest.current = onEnter
  useEffect(() => () => clearTimeout(timer.current), [])
  const enter = useCallback(() => {
    if (started.current) return
    started.current = true
    if (reducedMotion) {
      latest.current()
      return
    }
    setLaunching(true)
    timer.current = setTimeout(() => latest.current(), LAUNCH_MS)
  }, [reducedMotion])
  return { launching, enter }
}

/** The full-window brand screen shown once per launch on desktop: flashcards circling "rev". */
export function Landing({ onEnter }: { onEnter: () => void }) {
  const { colors, dark } = useTheme()
  const reducedMotion = useReducedMotion()
  const { launching, enter } = useEnter(onEnter, reducedMotion)
  const date = buildDate()
  const ink = dark ? 'textPrimary' : 'textOnBrand'

  useEffect(() => {
    if (Platform.OS !== 'web') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      enter()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enter])

  return (
    <View style={[styles.root, { backgroundColor: dark ? colors.bgCanvas : colors.brandPrimary }]}>
      <CardRing launching={launching} reducedMotion={reducedMotion} />
      <View {...dragRegion} style={styles.titleBar} />
      <View style={[styles.bottom, launching && styles.leaving]}>
        {date ? (
          <View>
            <Text variant="labelXs" color={ink} style={styles.label}>
              LAST UPDATED
            </Text>
            <Text variant="bodyMd" color={ink}>
              {date}
            </Text>
          </View>
        ) : (
          <View />
        )}
        <Pressable
          accessibilityRole="button"
          onPress={enter}
          // react-native-web also reports `focused`; the RN types do not know it.
          style={({ pressed, focused }: PressableStateCallbackType & { focused?: boolean }) => [
            styles.enter,
            { backgroundColor: dark ? colors.brandPrimary : colors.bgCanvas },
            focused && { outlineColor: colors[ink], outlineWidth: 2, outlineOffset: 3 },
            pressed && styles.pressed,
          ]}
        >
          <Text variant="bodyLgStrong" color={dark ? 'textOnBrand' : 'brandPrimary'}>
            Enter
          </Text>
          <Icon name="arrow-right" size={20} color={dark ? 'textOnBrand' : 'brandPrimary'} />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  // Where the Mac's title bar would be: drags the window, like the top bar on other screens.
  titleBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 56 },
  bottom: {
    position: 'absolute',
    left: 48,
    right: 48,
    bottom: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    // Dragging the ring still works between the date and the button.
    pointerEvents: 'box-none',
  },
  leaving: { opacity: 0 },
  label: { opacity: 0.8 },
  enter: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[24],
    borderRadius: radius.full,
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  pressed: { opacity: 0.8 },
})
