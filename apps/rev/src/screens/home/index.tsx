/**
 * 01 · Home. Stream A owns this folder. Stub: lists the courses from the server's pack index.
 * To do (Figma 9:2): greeting line with exam countdown, terms as sections, course icons/tones,
 * pinned courses, search, and the AI chat button.
 */
import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import {
  CourseRow,
  FloatingButton,
  IconButton,
  Screen,
  SectionHeader,
  Text,
  Wordmark,
} from '@/components'
import { loadIndex } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { space } from '@/theme/tokens'

export function Home() {
  const client = useClient()
  const index = useRequest(() => loadIndex(client), [client])
  return (
    <Screen
      header={
        <View style={styles.top}>
          <Wordmark />
          <IconButton icon="calculator" label="Grades" onPress={() => router.push('/grades')} />
        </View>
      }
      overlay={
        <>
          <FloatingButton kind="surface" icon="magnifying-glass" label="Search" />
          <FloatingButton label="Ask the tutor" />
        </>
      }
    >
      <View style={styles.greeting}>
        <Text variant="h1">Keep going</Text>
      </View>
      <SectionHeader title="Courses" />
      {index.error && (
        <Text color="dangerDefault" style={styles.pad}>
          {index.error.message}
        </Text>
      )}
      {index.data?.courses.map((c) => (
        <CourseRow
          key={c.code}
          title={c.code}
          detail={c.title}
          meta={`${c.counts.sections} sections · ${c.counts.practice} practice`}
          icon="book-open-text"
          onPress={() => router.push({ pathname: '/course/[code]', params: { code: c.code } })}
        />
      ))}
    </Screen>
  )
}

const styles = StyleSheet.create({
  top: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[20],
  },
  greeting: { paddingHorizontal: space[20], paddingVertical: space[8] },
  pad: { paddingHorizontal: space[20] },
})
