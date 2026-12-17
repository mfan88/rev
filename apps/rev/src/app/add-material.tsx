// E4 replaces this with screens/add-material.
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { Button, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, shadow } from '@/theme/tokens'

export default function AddMaterialRoute() {
  const router = useRouter()
  const { colors } = useTheme()
  return (
    <View style={styles.fill}>
      <Pressable
        accessibilityLabel="Close"
        onPress={() => router.back()}
        style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.shadow}66` }]}
      />
      <View
        style={[styles.card, { backgroundColor: colors.bgSurface, ...shadow.floating(colors) }]}
      >
        <Text variant="h3">Add course material</Text>
        <Text variant="bodySm" color="textMuted">
          Uploading arrives in the next update.
        </Text>
        <Button label="Close" kind="secondary" onPress={() => router.back()} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { width: 560, maxWidth: '100%', borderRadius: radius.lg, padding: 24, gap: 12 },
})
