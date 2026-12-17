import { Pressable, StyleSheet } from 'react-native'
import { Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'

/** Previous / Next page button under a Learn page. */
export function Pager({
  label,
  dir,
  onPress,
}: {
  label: string
  dir: 'prev' | 'next'
  onPress: () => void
}) {
  const { colors } = useTheme()
  const next = dir === 'next'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${next ? 'Next' : 'Previous'}: ${label}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pagerBtn,
        { borderColor: colors.borderDefault },
        next && styles.pagerNext,
        pressed && { backgroundColor: colors.bgSubtle },
      ]}
    >
      <Text variant="labelXs" color="textMuted">
        {next ? 'NEXT' : 'PREVIOUS'}
      </Text>
      <Text variant="labelMd" numberOfLines={2} style={next && styles.right}>
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pagerBtn: { flex: 1, borderWidth: 1, borderRadius: radius.lg, padding: space[12], gap: 2 },
  pagerNext: { alignItems: 'flex-end' },
  right: { textAlign: 'right' },
})
