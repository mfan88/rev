import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { Icon } from './icon'
import { Text } from './text'

/** List/Section header: an H2 title with an optional "more" caret. */
export function SectionHeader({ title, onMore }: { title: string; onMore?: () => void }) {
  const { colors } = useTheme()
  return (
    <View style={styles.base}>
      <Text variant="h2" accessibilityRole="header">
        {title}
      </Text>
      {onMore && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`More in ${title}`}
          onPress={onMore}
          style={[styles.more, { backgroundColor: colors.bgSubtle }]}
        >
          <Icon name="caret-right" size={18} />
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[20],
    paddingVertical: space[8],
  },
  more: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
