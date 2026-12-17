import { Pressable, StyleSheet } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, shadow } from '@/theme/tokens'
import { Icon, type IconName } from './icon'

type Props = {
  icon: IconName
  /** Required: icon buttons have no visible text. */
  label: string
  onPress?: () => void
  /** Subtle (44, subtle fill), Surface (44, bordered card) or Ghost (36, no fill). */
  kind?: 'subtle' | 'surface' | 'ghost'
}

/** Button/Icon: round icon button. */
export function IconButton({ icon, label, onPress, kind = 'subtle' }: Props) {
  const { colors } = useTheme()
  const size = kind === 'ghost' ? 36 : 44
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={kind === 'ghost' ? 4 : 0}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size },
        kind === 'subtle' && { backgroundColor: colors.bgSubtle },
        kind === 'surface' && {
          backgroundColor: colors.bgSurface,
          borderColor: colors.borderDefault,
          borderWidth: 1,
          ...shadow.card(colors),
        },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Icon name={icon} size={22} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.full },
})
