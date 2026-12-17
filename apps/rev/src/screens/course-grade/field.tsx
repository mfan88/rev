/** A bordered text field in the Figma "Final grade field" style (15:480), with an optional suffix. */
import { StyleSheet, TextInput, type TextInputProps, View, type ViewStyle } from 'react-native'
import { Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, type as typeRamp } from '@/theme/tokens'

type Props = TextInputProps & {
  suffix?: string
  size?: 'lg' | 'sm'
  containerStyle?: ViewStyle
}

export function Field({ suffix, size = 'lg', containerStyle, style, ...rest }: Props) {
  const { colors } = useTheme()
  const lg = size === 'lg'
  return (
    <View
      style={[
        styles.base,
        lg ? styles.lg : styles.sm,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong },
        containerStyle,
      ]}
    >
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[
          lg ? typeRamp.bodyLg : typeRamp.bodyMd,
          styles.input,
          { color: colors.textPrimary },
          style,
        ]}
        {...rest}
      />
      {suffix && (
        <Text variant={lg ? 'bodyLg' : 'bodyMd'} color="textMuted">
          {suffix}
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1 },
  lg: { height: 52, paddingLeft: 16, paddingRight: 12, borderRadius: radius.lg },
  sm: { height: 40, paddingHorizontal: 10, borderRadius: radius.md },
  input: { flex: 1, minWidth: 0, paddingVertical: 0 },
})
