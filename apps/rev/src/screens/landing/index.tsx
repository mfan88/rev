import { Pressable, StyleSheet, View } from 'react-native'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { useTheme } from '@/hooks/use-theme'
import { radius } from '@/theme/tokens'

/** The build date as "December 17, 2026", or null when unset or not a date. */
function buildDate(): string | null {
  const raw = process.env.EXPO_PUBLIC_BUILD_DATE
  if (!raw) return null
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' })
}

/** Figma 00 · Landing: the full-window brand screen shown once per launch on desktop. */
export function Landing({ onEnter }: { onEnter: () => void }) {
  const { colors } = useTheme()
  const date = buildDate()
  return (
    <View style={[styles.root, { backgroundColor: colors.brandPrimary }]}>
      <Text variant="wordmark" color="textOnBrand">
        rev
      </Text>
      <Text variant="displayLg" color="textOnBrand" style={styles.title}>
        Study Site
      </Text>
      <View style={styles.bottom}>
        {date ? (
          <View>
            <Text variant="labelXs" color="textOnBrand" style={styles.label}>
              LAST UPDATED
            </Text>
            <Text variant="bodyLg" color="textOnBrand">
              {date}
            </Text>
          </View>
        ) : (
          <View />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enter"
          onPress={onEnter}
          style={({ pressed }) => [
            styles.enter,
            { borderColor: colors.textOnBrand },
            pressed && { opacity: 0.7 },
          ]}
        >
          <Icon name="arrow-right" size={20} color="textOnBrand" />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 112,
    paddingVertical: 96,
    justifyContent: 'space-between',
  },
  title: { fontSize: 136, lineHeight: 144, letterSpacing: -4 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  label: { opacity: 0.8 },
  enter: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
