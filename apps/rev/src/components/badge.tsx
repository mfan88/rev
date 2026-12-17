import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, space, type Tone, tones } from '@/theme/tokens'
import { Text } from './text'

/** Badge: a small pill label on a subtle tone fill. */
export function Badge({ label, tone: t = 'brand' }: { label: string; tone?: Tone }) {
  const { colors } = useTheme()
  const { bg, fg } = tones[t]
  return (
    <View style={[styles.base, { backgroundColor: colors[bg] }]}>
      <Text variant="labelSm" color={fg}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    paddingHorizontal: space[8],
    paddingVertical: 3,
    borderRadius: radius.full,
  },
})
