/**
 * Flashcards with FSRS scheduling: due cards first (oldest due first), then new ones, 20 per
 * sitting. Answer the card, then rate it; "Again" brings it back three cards later. With `unit`
 * (a top-level section id) it is a self-paced pass instead: every card in that unit, due ones
 * first, with no cap.
 * Every rating is a review event, synced with the server like the web app's.
 */
import type { Item } from '@review/schema'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Button, NavHeader, Screen, Text } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { liveItems, loadDeck, loadManifest } from '@/lib/packs'
import {
  type CardMap,
  type Grade,
  intervalLabel,
  orderAll,
  pickDue,
  progress,
} from '@/lib/progress'
import { REQUEUE_GAP } from '@/lib/rounds'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { CourseMode } from '@/screens/learn/course-mode'
import { useOpenTutor } from '@/screens/tutor/open'
import { radius, space, type Tone, tones } from '@/theme/tokens'
import { courseTitle } from './decks'
import {
  DeskActions,
  DeskButton,
  DeskHeader,
  DeskPage,
  DeskProgress,
  QuestionCard,
} from './desktop'
import { type Answer, emptyAnswer, isReady, type Marked, mark } from './lib/answers'
import { hashSeed } from './lib/shuffle'
import { clock, placeOf, unitName, unitOf } from './lib/text'
import { ActionBar, Progress, TitleRow, TutorButton } from './parts'
import { Question } from './questions'
import { useNow } from './use-now'

const PER_SITTING = 20

export function Flashcards({ code, unit }: { code: string; unit?: string }) {
  const client = useClient()
  const { wide } = useLayout()
  const data = useRequest(async () => {
    await progress.sync(client)
    const [manifest, deck, states] = await Promise.all([
      loadManifest(client, code),
      loadDeck(client, code, 'cards'),
      progress.cardStates(code),
    ])
    const all = liveItems(deck)
    const u = unit ? unitOf(manifest, unit) : undefined
    const items = u ? all.filter((i) => unitOf(manifest, i.docRef)?.id === u.id) : all
    return { manifest, items, states, heading: u ? unitName(u) : 'Flashcards', all: !!u }
  }, [client, code, unit])
  const header = (right?: React.ReactNode) => (
    <>
      <NavHeader title={courseTitle(code, data.data?.manifest)} right={right} />
      <CourseMode code={code} mode="practice" />
    </>
  )
  if (!data.data && wide)
    return (
      <DeskPage>
        <DeskHeader eyebrow={courseTitle(code)} title="Flashcards" />
        {data.error ? (
          <>
            <Text color="dangerDefault">{`Couldn't load the cards: ${data.error.message}`}</Text>
            <View style={styles.deskStart}>
              <DeskButton label="Try again" kind="secondary" onPress={data.reload} />
            </View>
          </>
        ) : (
          <Text color="textMuted">Loading cards…</Text>
        )}
      </DeskPage>
    )
  if (!data.data)
    return (
      <Screen header={header()}>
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
  return <Sitting code={code} header={header} wide={wide} {...data.data} />
}

function Sitting({
  code,
  header,
  wide,
  manifest,
  items,
  states: initial,
  heading,
  all,
}: {
  code: string
  header: (right?: React.ReactNode) => React.ReactNode
  wide: boolean
  manifest: Awaited<ReturnType<typeof loadManifest>>
  items: Item[]
  states: CardMap
  heading: string
  /** Every card in `items`, not just the due ones, and no per-sitting cap. */
  all: boolean
}) {
  const client = useClient()
  const [states, setStates] = useState(initial)
  const [queue, setQueue] = useState(() =>
    all ? orderAll(initial, items, Date.now()) : pickDue(initial, items, Date.now(), PER_SITTING),
  )
  const [total] = useState(queue.length)
  const [done, setDone] = useState(0)
  /** Cards shown so far: keys the card view, so "Again" on the only card left still remounts it. */
  const [turn, setTurn] = useState(0)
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
    setTurn((t) => t + 1)
    if (grade === 1) {
      const at = Math.min(REQUEUE_GAP, rest.length)
      setQueue([...rest.slice(0, at), head, ...rest.slice(at)])
    } else {
      setQueue(rest)
      setDone((n) => n + 1)
    }
  }

  if (!card) {
    const upcoming = items.flatMap((i) => states.get(i.id)?.due ?? []).filter((d) => d > Date.now())
    const next = upcoming.length ? Math.min(...upcoming) : undefined
    const summary = `${
      total
        ? `You reviewed ${done} card${done === 1 ? '' : 's'}.`
        : 'Every card is scheduled for later.'
    }${next ? ` The next one is due ${new Date(next).toLocaleString()}.` : ''}`
    const back = () => router.replace({ pathname: '/course/[code]/practice', params: { code } })
    if (wide)
      return (
        <DeskPage footer={<DeskButton label="Back to practice" kind="secondary" onPress={back} />}>
          <DeskHeader eyebrow={heading} title={total ? 'Done for now' : 'Nothing due'} />
          <Text color="textSecondary">{summary}</Text>
        </DeskPage>
      )
    return (
      <Screen
        header={header()}
        footer={
          <ActionBar>
            <Button label="Back to practice" kind="secondary" style={styles.flex} onPress={back} />
          </ActionBar>
        }
      >
        <View style={styles.body}>
          <TitleRow
            eyebrow={heading.toUpperCase()}
            title={total ? 'Done for now' : 'Nothing due'}
          />
          <Text color="textSecondary">{summary}</Text>
        </View>
      </Screen>
    )
  }
  return (
    <CardView
      key={`${card.id}:${turn}`}
      code={code}
      header={header}
      wide={wide}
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
  wide,
  manifest,
  item,
  state,
  label,
  value,
  time,
  onRate,
}: {
  code: string
  header: (right?: React.ReactNode) => React.ReactNode
  wide: boolean
  manifest: Awaited<ReturnType<typeof loadManifest>>
  item: Item
  state: CardMap
  label: string
  value: number
  time: string
  onRate: (g: Grade) => void
}) {
  const openTutor = useOpenTutor()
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
  const tutor = () =>
    openTutor({
      course: code,
      item: item.id,
      about: `This card${place.title ? ` · ${place.title}` : ''}`,
    })
  const question = (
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
  )
  if (wide)
    return (
      <DeskPage>
        <DeskHeader
          eyebrow={place.unit ?? 'Flashcards'}
          title={place.title ?? 'Flashcards'}
          time={time}
        />
        <DeskProgress label={label} value={value} />
        <QuestionCard
          actions={
            <DeskActions onTutor={tutor}>
              {result ? (
                GRADES.map((g) => (
                  <DeskGrade
                    key={g.grade}
                    {...g}
                    interval={intervalLabel(prev, g.grade, now)}
                    suggested={result.correct ? g.grade === 3 : g.grade === 1}
                    onPress={() => onRate(g.grade)}
                  />
                ))
              ) : (
                <>
                  <DeskButton
                    label="Show answer"
                    kind="secondary"
                    onPress={() => setResult({ correct: false, points: 0 })}
                  />
                  <DeskButton
                    label="Check answer"
                    icon="check"
                    disabled={!isReady(answer)}
                    onPress={() => check()}
                  />
                </>
              )}
            </DeskActions>
          }
        >
          {question}
        </QuestionCard>
      </DeskPage>
    )
  return (
    <Screen
      header={header(<TutorButton onPress={tutor} />)}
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
    >
      <View style={styles.body}>
        <TitleRow
          eyebrow={place.unit ?? 'FLASHCARDS'}
          title={place.title ?? 'Flashcards'}
          time={time}
        />
        <Progress label={label} value={value} />
        {question}
      </View>
    </Screen>
  )
}

/** A rating button in the desktop actions row: label and the next interval, toned like the iPhone's. */
function DeskGrade({
  label,
  tone,
  interval,
  suggested,
  onPress,
}: {
  label: string
  tone: Tone
  interval: string
  suggested: boolean
  onPress: () => void
}) {
  const { colors } = useTheme()
  const t = tones[tone]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, next in ${interval}`}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.deskGrade,
        {
          backgroundColor: pressed || hovered ? colors.bgSelected : colors[t.bg],
          borderColor: suggested ? colors[t.solid] : colors[t.bg],
        },
      ]}
    >
      <Text variant="labelMd" color={t.fg}>
        {label}
      </Text>
      <Text variant="labelSm" color="textSecondary">
        {interval}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  deskStart: { flexDirection: 'row' },
  deskGrade: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    height: 38,
    paddingHorizontal: space[16],
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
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
