import { useMemo, useRef, useState } from 'react'
import { PanResponder, StyleSheet, View, type ViewStyle } from 'react-native'
import { assistantWidth, clampAssistantWidth } from '@/hooks/layout'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { AssistantPanelBody } from '@/screens/tutor/panel'
import { useShell } from './shell-state'
import { RAIL_WIDTH, SIDEBAR_WIDTH } from './sidebar'

/** Keyboard step for the resize handle (VoiceOver increment / decrement). */
const STEP = 20

/**
 * Assistant panel, right of the main content (Review Web "App / Assistant Panel"). The top bar's
 * sparkle button opens and closes it; the body lives in `screens/tutor/panel`. Dragging its left
 * edge resizes it between `assistantWidth.min` and `.max` (less if the window is too narrow), and
 * the width is remembered.
 */
export function AssistantPanel() {
  const { colors } = useTheme()
  const { width: windowWidth } = useLayout()
  const { sidebarOpen, assistantWidth: chosen, setAssistantWidth } = useShell()
  const sidebar = sidebarOpen ? SIDEBAR_WIDTH : RAIL_WIDTH
  const clamp = (w: number) => clampAssistantWidth(w, windowWidth, sidebar)

  /** Width while a drag is under way; undefined otherwise. */
  const [dragging, setDragging] = useState<number>()
  const [hover, setHover] = useState(false)
  const start = useRef(0)
  const live = useRef({ clamp, chosen, setAssistantWidth })
  live.current = { clamp, chosen, setAssistantWidth }

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          start.current = live.current.clamp(live.current.chosen)
          setDragging(start.current)
        },
        // The handle is on the left edge, so dragging left (negative dx) widens the panel.
        onPanResponderMove: (_e, g) => setDragging(live.current.clamp(start.current - g.dx)),
        onPanResponderRelease: (_e, g) => {
          live.current.setAssistantWidth(live.current.clamp(start.current - g.dx))
          setDragging(undefined)
        },
        onPanResponderTerminate: () => setDragging(undefined),
      }),
    [],
  )

  const width = dragging ?? clamp(chosen)
  const active = dragging !== undefined || hover
  return (
    <View
      accessibilityRole="complementary"
      accessibilityLabel="Study assistant"
      style={[
        styles.root,
        { width, backgroundColor: colors.bgCanvas, borderLeftColor: colors.borderDefault },
      ]}
    >
      <AssistantPanelBody />
      <View
        {...responder.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel="Resize assistant"
        accessibilityValue={{ min: assistantWidth.min, max: assistantWidth.max, now: width }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          setAssistantWidth(
            clamp(width + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP)),
          )
        }
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        style={[styles.handle, webHandle]}
      >
        <View style={[styles.line, active && { backgroundColor: colors.borderStrong }]} />
      </View>
    </View>
  )
}

// react-native-web understands these; the RN style types do not list col-resize.
const webHandle = { cursor: 'col-resize', userSelect: 'none' } as unknown as ViewStyle

const styles = StyleSheet.create({
  root: { borderLeftWidth: 1 },
  // Straddles the border: 4 px outside the panel, 4 px inside.
  handle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: -5,
    width: 9,
    alignItems: 'center',
    zIndex: 1,
  },
  line: { width: 2, height: '100%' },
})
