/**
 * Flashcards with FSRS scheduling: due cards first (oldest due first), then new ones, 20 per
 * sitting. Answer the card, then rate it; "Again" brings it back three cards later.
 * Every rating is a review event, synced with the server like the web app's.
 */
import type { Item } from '@review/schema'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Button, FloatingButton, NavHeader, Screen, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { liveItems, loadDeck, loadManifest } from '@/lib/packs'
import { type CardMap, type Grade, intervalLabel, pickDue, progress } from '@/lib/progress'
import { REQUEUE_GAP } from '@/lib/rounds'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { CourseMode } from '@/screens/learn/course-mode'
import { radius, space, type Tone, tones } from '@/theme/tokens'
import { courseTitle } from './decks'
import { type Answer, emptyAnswer, isReady, type Marked, mark } from './lib/answers'
import { hashSeed } from './lib/shuffle'
import { clock, placeOf } from './lib/text'
import { ActionBar, Progress, TitleRow } from './parts'
import { Question } from './questions'
import { useNow } from './use-now'

const PER_SITTING = 20

export function Flashcards({ code }: { code: string }) {
  const client = useClient()
  const data = useRequest(async () => {
    await progress.sync(client)
    const [manifest, deck, states] = await Promise.all([
      loadManifest(client, code),
      loadDeck(client, code, 'cards'),
      progress.cardStates(code),
    ])
    return { manifest, items: liveItems(deck), states }
  }, [client, code])
  const header = (
    <>
      <NavHeader title={courseTitle(code, data.data?.manifest)} />
      <CourseMode code={code} mode="practice" />
    </>
  )
  if (!data.data)
    return (
      <Screen header={header}>
        <View style={styles.body}>
          {data.error ? (
            <>
              <Text color="dangerDefault">{`Couldn't load the cards: ${data.error.message}`}</Text>
              <Button label="Try again" kind="secondary" onPress={data.reload} />
            </>
          ) : (
            <Text color="textMuted">Loading cards…</Text>
          )}
        </View>
      </Screen>
    )
  return <Sitting code={code} header={header} {...data.data} />
}

function Sitting({
  code,
  header,
  manifest,
  items,
  states: initial,
}: {
  code: string
  header: React.ReactNode
  manifest: Awaited<ReturnType<typeof loadManifest>>
  items: Item[]
  states: CardMap
}) {
  const client = useClient()
  const [states, setStates] = useState(initial)
  const [queue, setQueue] = useState(() => pickDue(initial, items, Date.now(), PER_SITTING))
  const [total] = useState(queue.length)
  const [done, setDone] = useState(0)
  const [opened] = useState(() => Date.now())
  const now = useNow()

  const card = queue[0]
  const rate = (grade: Grade) => {
    if (!card) return
    void progress
      .record(code, card.id, grade)
      .then(() => progress.cardStates(code))
      .then(setStates)
      .then(() => progress.sync(client))
    const [head, ...rest] = queue
    if (!head) return
    if (grade === 1) {
      const at = Math.min(REQUEUE_GAP, rest.length)
      setQueue([...rest.slice(0, at), head, ...rest.slice(at)])
    } else {
      setQueue(rest)
      setDone((n) => n + 1)
    }
  }

  if (!card) {
    const upcoming = [...states.values()].map((s) => s.due).filter((d) => d > Date.now())
    const next = upcoming.length ? Math.min(...upcoming) : undefined
    return (
      <Screen
        header={header}
        footer={
          <ActionBar>
            <Button
              label="Back to practice"
              kind="secondary"
              style={styles.flex}
              onPress={() =>
                router.replace({ pathname: '/course/[code]/practice', params: { code } })
              }
            />
          </ActionBar>
        }
      >
        <View style={styles.body}>
          <TitleRow eyebrow="FLASHCARDS" title={total ? 'Done for now' : 'Nothing due'} />
          <Text color="textSecondary">
            {total
              ? `You reviewed ${done} card${done === 1 ? '' : 's'}.`
              : 'Every card is scheduled for later.'}
            {next ? ` The next one is due ${new Date(next).toLocaleString()}.` : ''}
          </Text>
        </View>
      </Screen>
    )
  }
  return (
    <CardView
      key={`${card.id}:${queue.length}`}
      code={code}
      header={header}
      manifest={manifest}
      item={card}
      state={states}
      label={`Card ${Math.min(done + 1, total)} of ${total} · ${queue.length} left`}
      value={total ? done / total : 0}
      time={clock(now - opened)}
      onRate={rate}
    />
  )
}

const GRADES: { grade: Grade; label: string; tone: Tone }[] = [
  { grade: 1, label: 'Again', tone: 'danger' },
  { grade: 2, label: 'Hard', tone: 'warning' },
  { grade: 3, label: 'Good', tone: 'success' },
  { grade: 4, label: 'Easy', tone: 'brand' },
]

function CardView({
  code,
  header,
  manifest,
  item,
  state,
  label,
  value,
  time,
  onRate,
}: {
  code: string
  header: React.ReactNode
  manifest: Awaited<ReturnType<typeof loadManifest>>
  item: Item
  state: CardMap
  label: string
  value: number
  time: string
  onRate: (g: Grade) => void
}) {
  const { colors } = useTheme()
  const [answer, setAnswer] = useState<Answer>(() => emptyAnswer(item))
  const [result, setResult] = useState<Marked>()
  const seed = useMemo(() => hashSeed(`${item.id}:${Date.now()}`), [item])
  const place = placeOf(manifest, item.docRef)
  const now = Date.now()
  const prev = state.get(item.id)
  const check = (a: Answer = answer) => {
    if (!result && isReady(a)) setResult(mark(item, a))
  }
  return (
    <Screen
      header={header}
      footer={
        <ActionBar>
          {result ? (
            GRADES.map((g) => {
              const t = tones[g.tone]
              const suggested = result.correct ? g.grade === 3 : g.grade === 1
              return (
                <Pressable
                  key={g.grade}
                  accessibilityRole="button"
                  accessibilityLabel={`${g.label}, next in ${intervalLabel(prev, g.grade, now)}`}
                  onPress={() => onRate(g.grade)}
                  style={({ pressed }) => [
                    styles.grade,
                    {
                      backgroundColor: pressed ? colors.bgSelected : colors[t.bg],
                      borderColor: suggested ? colors[t.solid] : colors[t.bg],
                    },
                  ]}
                >
                  <Text variant="bodyMdStrong" color={t.fg}>
                    {g.label}
                  </Text>
                  <Text variant="labelSm" color="textSecondary">
                    {intervalLabel(prev, g.grade, now)}
                  </Text>
                </Pressable>
              )
            })
          ) : (
            <>
              <Button
                label="Show answer"
                kind="secondary"
                style={styles.flex}
                onPress={() => setResult({ correct: false, points: 0 })}
              />
              <Button
                label="Check answer"
                disabled={!isReady(answer)}
                style={styles.flex}
                onPress={() => check()}
              />
            </>
          )}
        </ActionBar>
      }
      overlay={
        <>
          <View />
          <FloatingButton
            label="Ask the tutor"
            onPress={() =>
              router.push({
                pathname: '/tutor',
                params: {
                  course: code,
                  item: item.id,
                  about: `This card${place.title ? ` · ${place.title}` : ''}`,
                },
              })
            }
          />
        </>
      }
    >
      <View style={styles.body}>
        <TitleRow
          eyebrow={place.unit ?? 'FLASHCARDS'}
          title={place.title ?? 'Flashcards'}
          time={time}
        />
        <Progress label={label} value={value} />
        <Question
          course={code}
          item={item}
          answer={answer}
          onChange={setAnswer}
          result={result}
          seed={seed}
          onAutoCheck={check}
          onSubmit={() => check()}
        />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: space[20], paddingTop: space[12], paddingBottom: space[24], gap: 14 },
  grade: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
})
