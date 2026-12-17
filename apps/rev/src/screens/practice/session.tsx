/**
 * 03 · Practice question (Figma 11:147) for a mastery round: one question at a time, checked as
 * you go; a miss comes back three questions later and again next round. Answers are logged as
 * review events (first try good = 3, a miss = 1) and synced with the server.
 */
import type { Item } from '@review/schema'
import { router } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, FloatingButton, IconButton, NavHeader, Screen, Text } from '@/components'
import { progress } from '@/lib/progress'
import {
  answerMastery,
  cleared,
  deferMastery,
  nextRound,
  roundDone,
  shuffled,
  startMastery,
  struggled,
} from '@/lib/rounds'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { CourseMode } from '@/screens/learn/course-mode'
import { space } from '@/theme/tokens'
import { courseTitle, type DeckInfo, loadDeckInfo } from './decks'
import { type Answer, emptyAnswer, isReady, type Marked, mark } from './lib/answers'
import { hashSeed } from './lib/shuffle'
import { clock, placeOf, snippet } from './lib/text'
import { ActionBar, HubRow, Progress, TitleRow } from './parts'
import { Question } from './questions'
import { useNow } from './use-now'
import { useRound } from './use-round'

export function PracticeSession({
  code,
  deck,
  item,
}: {
  code: string
  deck?: string
  item?: string
}) {
  const client = useClient()
  const info = useRequest(() => loadDeckInfo(client, code, deck), [client, code, deck])
  const title = courseTitle(code, info.data?.manifest)
  const header = (
    <>
      <NavHeader title={title} />
      <CourseMode code={code} mode="practice" />
    </>
  )
  if (!info.data)
    return (
      <Screen header={header}>
        <View style={styles.body}>
          {info.error ? (
            <>
              <Text color="dangerDefault">{`Couldn't load practice: ${info.error.message}`}</Text>
              <Button label="Try again" kind="secondary" onPress={info.reload} />
            </>
          ) : (
            <Text color="textMuted">Loading questions…</Text>
          )}
        </View>
      </Screen>
    )
  return <Round code={code} info={info.data} header={header} start={item} />
}

function Round({
  code,
  info,
  header,
  start,
}: {
  code: string
  info: DeckInfo
  header: React.ReactNode
  start?: string
}) {
  const client = useClient()
  const ids = useMemo(() => info.items.map((i) => i.id), [info.items])
  const byId = useMemo(() => new Map(info.items.map((i) => [i.id, i])), [info.items])
  const { state, apply } = useRound(client, code, info.key, ids)
  const opened = useRef(Date.now())
  const now = useNow()

  // `?item=` (e.g. from Learn) brings that question to the front of the round once.
  const jumped = useRef(false)
  useEffect(() => {
    if (!state || jumped.current || !start) return
    jumped.current = true
    if (state.queue.includes(start) && state.queue[0] !== start)
      apply((s, t) => ({ ...s, queue: [start, ...s.queue.filter((x) => x !== start)], updated: t }))
  }, [state, start, apply])

  // Pull other devices' reviews when a round opens.
  useEffect(() => {
    void progress.sync(client)
  }, [client])

  if (!info.items.length)
    return (
      <Screen header={header}>
        <View style={styles.body}>
          <Text color="textMuted">Nothing to practice here yet.</Text>
        </View>
      </Screen>
    )
  if (!state)
    return (
      <Screen header={header}>
        <View style={styles.body}>
          <Text color="textMuted">Loading your round…</Text>
        </View>
      </Screen>
    )

  const restart = () => apply((_s, t) => startMastery(shuffled(ids), t))
  if (roundDone(state)) {
    const hard = struggled(state)
    return (
      <Screen
        header={header}
        footer={
          <ActionBar>
            <Button label="Start over" kind="secondary" onPress={restart} style={styles.flex} />
            {hard.length > 0 && (
              <Button
                label={`Round ${state.round + 1} (${hard.length})`}
                icon="arrow-right"
                onPress={() => apply((s, t) => nextRound(s, t))}
                style={styles.flex}
              />
            )}
          </ActionBar>
        }
      >
        <View style={styles.body}>
          <TitleRow eyebrow={`ROUND ${state.round}`} title="Round complete" />
          <Text color="textSecondary">
            {hard.length
              ? `All ${state.order.length} cleared. ${hard.length} took more than one try; the next round brings them back, hardest first.`
              : `All ${state.order.length} cleared, every one right first time.`}
          </Text>
          {hard.slice(0, 10).map((h) => (
            <HubRow
              key={h.id}
              icon="target"
              tone="warning"
              title={snippet(byId.get(h.id)?.prompt ?? h.id, 60)}
              detail={`Missed ${h.misses}×`}
              onPress={() =>
                router.push({
                  pathname: '/tutor',
                  params: {
                    course: code,
                    item: h.id,
                    about: snippet(byId.get(h.id)?.prompt ?? h.id, 40),
                  },
                })
              }
            />
          ))}
        </View>
      </Screen>
    )
  }

  const id = state.queue[0] as string
  const current = byId.get(id)
  const done = cleared(state)
  const total = state.order.length
  const position = `Question ${done + 1} of ${total} · ${done} cleared`
  return (
    <Asking
      key={`${state.round}:${id}:${state.queue.length}`}
      code={code}
      info={info}
      header={header}
      item={current}
      label={state.round > 1 ? `Round ${state.round} · ${position}` : position}
      value={total ? done / total : 0}
      time={clock(now - opened.current)}
      missed={(state.misses[id] ?? 0) > 0}
      canDefer={state.queue.length > 1}
      onAnswered={(correct) => apply((s, t) => answerMastery(s, correct, t))}
      onDefer={() => apply((s, t) => deferMastery(s, t))}
      onRestart={restart}
      about={`Question ${done + 1}`}
    />
  )
}

/** One question and its action bar. Keyed by question, so its local state resets per question. */
function Asking({
  code,
  info,
  header,
  item,
  label,
  value,
  time,
  missed,
  canDefer,
  onAnswered,
  onDefer,
  onRestart,
  about,
}: {
  code: string
  info: DeckInfo
  header: React.ReactNode
  item: Item | undefined
  label: string
  value: number
  time: string
  missed: boolean
  canDefer: boolean
  onAnswered: (correct: boolean) => void
  onDefer: () => void
  onRestart: () => void
  /** Tutor subtitle start, e.g. "Question 4". */
  about: string
}) {
  const client = useClient()
  const [answer, setAnswer] = useState<Answer | undefined>(item ? emptyAnswer(item) : undefined)
  const [result, setResult] = useState<Marked>()
  const [judging, setJudging] = useState(false)
  const [aiFeedback, setAiFeedback] = useState<string>()
  const [menu, setMenu] = useState(false)
  const seed = useMemo(() => hashSeed(`${item?.id}:${Date.now()}`), [item])
  const place = placeOf(info.manifest, item?.docRef)
  if (!item || !answer) return null

  const check = async (a: Answer = answer) => {
    if (result || judging || !isReady(a)) return
    const r = mark(item, a)
    if (!r.correct && item.type === 'short' && item.aiFallback && a.type === 'short') {
      // A wrong short answer gets a second look from Claude; any failure keeps "wrong".
      setJudging(true)
      try {
        const j = await client.judge(code, item.id, a.text)
        if (j.correct) {
          setAiFeedback(j.feedback)
          setResult({ correct: true, points: 1 })
          return
        }
      } catch {
        // keep the checker's verdict
      } finally {
        setJudging(false)
      }
    }
    setResult(r)
  }

  const next = () => {
    if (!result) return
    // Grade 1 on the first miss this round; 3 only for a clean first-time answer.
    if (!missed) {
      void progress.record(code, item.id, result.correct ? 3 : 1).then(() => progress.sync(client))
    }
    onAnswered(result.correct)
  }

  const diagramPending = item.type === 'diagram' && !result
  const primary = result
    ? { label: 'Next question', icon: 'arrow-right' as const, onPress: next, disabled: false }
    : diagramPending
      ? answer.type === 'diagram' && answer.result
        ? {
            label: 'See result',
            icon: null,
            onPress: () => setResult(mark(item, answer)),
            disabled: false,
          }
        : {
            label: 'Skip diagram',
            icon: null,
            onPress: () => setResult({ correct: false, points: 0 }),
            disabled: false,
          }
      : {
          label: judging ? 'Checking…' : 'Check answer',
          icon: null,
          onPress: () => void check(),
          disabled: judging || !isReady(answer),
        }

  return (
    <Screen
      header={
        <>
          {menu ? (
            <NavHeader
              title="Practice"
              right={<IconButton icon="x" label="Close menu" onPress={() => setMenu(false)} />}
            />
          ) : (
            <NavHeader
              title={courseTitle(code, info.manifest)}
              right={
                <IconButton icon="dots-three" label="Round options" onPress={() => setMenu(true)} />
              }
            />
          )}
          {menu ? (
            <View style={styles.menu}>
              <Button
                label="Start this round over"
                kind="secondary"
                onPress={() => {
                  setMenu(false)
                  onRestart()
                }}
              />
              <Button
                label="All practice"
                kind="secondary"
                onPress={() =>
                  router.replace({ pathname: '/course/[code]/practice', params: { code } })
                }
              />
            </View>
          ) : (
            <CourseMode code={code} mode="practice" />
          )}
        </>
      }
      footer={
        <ActionBar>
          <Button
            label="Review later"
            kind="secondary"
            disabled={!canDefer || !!result}
            onPress={onDefer}
            style={styles.flex}
          />
          <Button
            label={primary.label}
            icon={primary.icon}
            disabled={primary.disabled}
            onPress={primary.onPress}
            style={styles.flex}
          />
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
                  about: `${about}${place.title ? ` · ${place.title}` : ''}`,
                },
              })
            }
          />
        </>
      }
    >
      <View style={styles.body}>
        <TitleRow
          eyebrow={place.unit ?? info.title.toUpperCase()}
          title={place.title ?? info.title}
          time={time}
        />
        <Progress label={label} value={value} />
        <Question
          course={code}
          item={item}
          answer={answer}
          onChange={setAnswer}
          result={result}
          aiFeedback={aiFeedback}
          locked={judging}
          seed={seed}
          multiple={info.multiple}
          onAutoCheck={(a) => void check(a)}
          onSubmit={() => void check()}
        />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: space[20], paddingTop: space[12], paddingBottom: space[24], gap: 14 },
  menu: { gap: space[8], paddingHorizontal: space[20], paddingBottom: space[8] },
})
