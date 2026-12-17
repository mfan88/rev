import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, space, type Tone, tones } from '@/theme/tokens'
import { Icon, type IconName } from './icon'
import { Text } from './text'

type Props = {
  title: string
  detail: string
  meta: string
  icon: IconName
  /** Tile color pair. */
  tone?: Tone
  pinned?: boolean
  onPress?: () => void
  /** Home uses it to pin or unpin. */
  onLongPress?: () => void
}

/** List/Course row: Home's row for one course. 96 tall with a 72 tile. */
export function CourseRow({
  title,
  detail,
  meta,
  icon,
  tone: t = 'brand',
  pinned,
  onPress,
  onLongPress,
}: Props) {
  const { colors } = useTheme()
  const { bg, fg } = tones[t]
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.base, pressed && { backgroundColor: colors.bgSubtle }]}
    >
      <View style={[styles.tile, { backgroundColor: colors[bg] }]}>
        <Icon name={icon} size={34} color={fg} />
      </View>
      <View style={styles.text}>
        <Text variant="bodyLgStrong" numberOfLines={1}>
          {title}
        </Text>
        <Text color="textSecondary" numberOfLines={1}>
          {detail}
        </Text>
        <Text color="textMuted" numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {pinned && <Icon name="bookmark-simple" size={26} />}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    height: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[16],
    paddingHorizontal: space[20],
    paddingVertical: space[8],
  },
  tile: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
})
