import { Pressable, StyleSheet } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { Icon } from './icon'
import { Text } from './text'

/** Chip/Suggestion: a sparkle and a prompt, used for suggested actions and tutor follow-ups. */
export function SuggestionChip({ label, onPress }: { label: string; onPress?: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: pressed ? colors.bgSelected : colors.bgSubtle,
          borderColor: colors.borderDefault,
        },
      ]}
    >
      <Icon name="sparkle" size={18} />
      <Text variant="labelMd">{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: radius.full,
  },
})
