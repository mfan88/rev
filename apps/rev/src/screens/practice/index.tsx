/**
 * 03 · Course · Practice question. Stream B owns this folder. Stub: one question from the
 * practice deck with the option states wired.
 * To do (Figma 11:147): every item type (MCQ, short, order, cloze, grid, problem, diagram),
 * timer, progress, explanation card, rounds sync, progress events, cards, mock exams.
 */
import type { McqItem } from '@review/schema'
import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import {
  Button,
  FloatingButton,
  Html,
  NavHeader,
  type OptionState,
  QuizOption,
  Screen,
  Text,
} from '@/components'
import { liveItems, loadDeck } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { CourseMode } from '@/screens/learn/course-mode'
import { space } from '@/theme/tokens'

export function Practice({
  code,
  deck = 'practice',
}: {
  code: string
  deck?: string
  item?: string
}) {
  const client = useClient()
  const kind = deck === 'cards' ? 'cards' : 'practice'
  const items = useRequest(() => loadDeck(client, code, kind).then(liveItems), [client, code, kind])
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const mcqs = (items.data ?? []).filter((i): i is McqItem => i.type === 'mcq')
  const q = mcqs[index]
  const stateOf = (i: number): OptionState => {
    if (picked === null || !q) return 'default'
    if (q.answer.includes(i)) return 'correct'
    return i === picked ? 'wrong' : 'default'
  }
  return (
    <Screen
      header={
        <>
          <NavHeader title={code} />
          <CourseMode code={code} mode="practice" />
        </>
      }
      footer={
        <View style={styles.actions}>
          <Button
            label="Next question"
            icon="arrow-right"
            style={styles.flex}
            onPress={() => {
              setPicked(null)
              setIndex((n) => (mcqs.length ? (n + 1) % mcqs.length : 0))
            }}
          />
        </View>
      }
      overlay={
        <>
          <View />
          <FloatingButton
            label="Ask the tutor"
            onPress={() =>
              router.push({ pathname: '/tutor', params: { course: code, item: q?.id } })
            }
          />
        </>
      }
    >
      <View style={styles.body}>
        <Text variant="labelXs" color="textMuted">
          {`QUESTION ${index + 1} OF ${mcqs.length}`}
        </Text>
        {q && <Html html={q.prompt} />}
        {q?.options.map((o, i) => (
          <QuizOption
            key={o}
            letter={String.fromCharCode(65 + i)}
            answer={o}
            state={stateOf(i)}
            disabled={picked !== null}
            onPress={() => setPicked(i)}
          />
        ))}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[12], gap: space[12] },
  actions: { flexDirection: 'row', gap: space[12], paddingHorizontal: space[20], paddingTop: 13 },
  flex: { flex: 1 },
})
