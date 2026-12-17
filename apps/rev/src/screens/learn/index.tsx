/**
 * 02 · Course · Learn. Stream A owns this folder. Stub: the course title and its sections.
 * To do (Figma 10:98): render a section's doc HTML natively, section picker, suggested-action
 * chips, and the bottom composer that opens the tutor with the section as context.
 */
import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { Badge, ChatComposer, IconButton, NavHeader, Screen, Text } from '@/components'
import { loadManifest } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { space } from '@/theme/tokens'
import { CourseMode } from './course-mode'

export function Learn({ code, section }: { code: string; section?: string }) {
  const client = useClient()
  const manifest = useRequest(() => loadManifest(client, code), [client, code])
  const m = manifest.data
  return (
    <Screen
      header={
        <>
          <NavHeader
            title={m ? `${m.code} · ${m.title}` : code}
            right={
              <IconButton
                icon="list-checks"
                label="Long answers"
                onPress={() =>
                  router.push({ pathname: '/course/[code]/long-answers', params: { code } })
                }
              />
            }
          />
          <CourseMode code={code} mode="learn" />
        </>
      }
      footer={
        <ChatComposer
          onSend={(text) =>
            router.push({ pathname: '/tutor', params: { course: code, section, q: text } })
          }
        />
      }
    >
      <View style={styles.body}>
        <Badge label={m?.term ?? '…'} />
        {m?.sections.map((s) => (
          <Pressable key={s.id} onPress={() => router.setParams({ section: s.id })}>
            <Text variant={s.id === section ? 'bodyLgStrong' : 'bodyLg'}>{s.title}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[12], gap: space[12] },
})
