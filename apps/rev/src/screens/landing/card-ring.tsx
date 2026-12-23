import { StyleSheet, View } from 'react-native'
import { Text } from '@/components/text'
import { useTheme } from '@/hooks/use-theme'

export type CardRingProps = {
  /** True once the user enters: the ring speeds up and the cards fly past the viewer. */
  launching: boolean
  /** Draw one still frame instead of moving. */
  reducedMotion: boolean
}

/** The landing only opens on the Mac (card-ring.web.tsx); native builds just need the word. */
export function CardRing(_: CardRingProps) {
  const { dark } = useTheme()
  return (
    <View style={styles.root}>
      <Text
        variant="wordmark"
        color={dark ? 'textPrimary' : 'textOnBrand'}
        accessibilityRole="header"
      >
        rev
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
})
