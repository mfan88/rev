import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { Icon } from '../icon'
import { Text } from '../text'
import { useShell } from './shell-state'

/** Assistant panel: 340 wide, left of the sidebar. */
export function AssistantPanel() {
  const { colors } = useTheme()
  const { setAssistantOpen } = useShell()
  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.bgCanvas, borderRightColor: colors.borderDefault },
      ]}
    >
      <View style={styles.header}>
        <Text variant="labelMd" color="textSecondary">
          Assistant
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close assistant"
          onPress={() => setAssistantOpen(false)}
          style={({ pressed }) => [styles.close, pressed && { backgroundColor: colors.bgSubtle }]}
        >
          <Icon name="x" size={18} color="textSecondary" />
        </Pressable>
      </View>
      {/* Task E5 replaces this body with the study assistant. */}
      <View style={styles.body}>
        <Icon name="sparkle" size={22} color="textMuted" />
        <Text variant="bodySm" color="textMuted">
          The study assistant moves here soon.
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { width: 340, borderRightWidth: 1 },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[16],
  },
  close: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[8] },
})
