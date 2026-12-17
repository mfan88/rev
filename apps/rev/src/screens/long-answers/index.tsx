/**
 * 05 · Course · Long answers. Stream A owns this folder. Stub only.
 * To do (Figma 12:354): predicted long answers for the final, answer cards with a likelihood
 * badge and code blocks. Find where the pack keeps them (exam sections / docs) before building.
 */
import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { Badge, FloatingButton, NavHeader, Screen, Text } from '@/components'
import { space } from '@/theme/tokens'

export function LongAnswers({ code }: { code: string }) {
  return (
    <Screen
      header={<NavHeader title={`${code} · Long answers`} />}
      overlay={
        <>
          <View />
          <FloatingButton
            label="Ask the tutor"
            onPress={() => router.push({ pathname: '/tutor', params: { course: code } })}
          />
        </>
      }
    >
      <View style={styles.body}>
        <Text variant="labelXs" color="textMuted">
          PREDICTED FOR THE FINAL
        </Text>
        <Text variant="h1">Predicted long answers</Text>
        <Badge label="Coming soon" tone="neutral" />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[8], gap: space[8] },
})
