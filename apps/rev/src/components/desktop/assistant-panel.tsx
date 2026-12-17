import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { AssistantPanelBody } from '@/screens/tutor/panel'

/**
 * Assistant panel: 340 wide, right of the main content (Review Web "App / Assistant Panel"). The top
 * bar's toggle (right end) opens and closes it; the body lives in `screens/tutor/panel`.
 */
export function AssistantPanel() {
  const { colors } = useTheme()
  return (
    <View
      accessibilityRole="complementary"
      accessibilityLabel="Study assistant"
      style={[
        styles.root,
        { backgroundColor: colors.bgCanvas, borderLeftColor: colors.borderDefault },
      ]}
    >
      <AssistantPanelBody />
    </View>
  )
}

const styles = StyleSheet.create({
  root: { width: 340, borderLeftWidth: 1 },
})
