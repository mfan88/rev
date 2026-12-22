/**
 * A timed exam or mock (as the web app's ExamRunner): intro with the rules and sections, one
 * question at a time with a countdown, flags and a question strip, submit (or auto-submit at
 * the deadline), then marks per section and a review of every question. Diagrams are graded
 * from a photo after submit, and Claude regrades wrong short answers. The attempt is saved on
 * the device and resumes after a restart.
 */
import type { Exam, Item } from '@review/schema'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Button, Html, NavHeader, Screen, StatCard, Text } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { useOpenTutor } from '@/screens/tutor/open'
import { radius, space } from '@/theme/tokens'
import {
  DeskActions,
  DeskButton,
  DeskCard,
  DeskHeader,
  DeskPage,
  DeskProgress,
  QuestionCard,
} from './desktop'
import { examStore, type SyncStorage } from './exam-store'
import { type Answer, fromStored, mark, toStored } from './lib/answers'
import {
  createExam,
  type ExamState,
  examItems,
  itemMarks,
  itemPoints,
  itemScoring,
  remainingMs,
  scoreExam,
} from './lib/exam'
import { hashSeed } from './lib/shuffle'
import { clock, snippet } from './lib/text'
import { ActionBar, HubRow, Pill, Progress, TitleRow, TutorButton } from './parts'
import { Question } from './questions'
import { useNow } from './use-now'
import { useRegrade } from './use-regrade'

export const examStateKey = (code: string, exam: Exam) => `exam:${code}:${exam.id}`

/** Loads the saved attempt, then runs the exam. */
export function ExamRunner({ code, exam }: { code: string; exam: Exam }) {
  const key = examStateKey(code, exam)
  const [storage, setStorage] = useState<SyncStorage>()
  useEffect(() => {
    let live = true
    void examStore.preload([key]).then((s) => live && setStorage(s))
    return () => {
      live = false
    }
  }, [key])
  const { wide } = useLayout()
  if (!storage && wide)
    return (
      <DeskPage>
        <DeskHeader title={exam.title} />
        <Text color="textMuted">Loading…</Text>
      </DeskPage>
    )
  if (!storage)
    return (
      <Screen header={<NavHeader title={exam.title} />}>
        <View style={styles.body}>
          <Text color="textMuted">Loading…</Text>
        </View>
      </Screen>
    )
  return <Run code={code} exam={exam} storageKey={key} storage={storage} />
}

function Run({
  code,
  exam,
  storageKey,
  storage,
}: {
  code: string
  exam: Exam
  storageKey: string
  storage: SyncStorage
}) {
  const store = useMemo(() => createExam(exam, storage, storageKey), [exam, storage, storageKey])
  const [s, setS] = useState<ExamState>(store.state)
  // Submitted while open (button or timeout), not loaded already submitted.
  const [justSubmitted, setJustSubmitted] = useState(false)
  const dispatch = (a: Parameters<typeof store.dispatch>[0]) => {
    const before = store.state.phase
    store.dispatch(a)
    if (before === 'running' && store.state.phase === 'submitted') setJustSubmitted(true)
    setS(store.state)
  }
  const now = useNow(1000, s.phase === 'running')
  // The deadline submits on its own.
  useEffect(() => {
    if (s.phase === 'running' && remainingMs(s, now) === 0) dispatch({ type: 'tick', now })
  })

  if (s.phase === 'intro')
    return <Intro exam={exam} onStart={() => dispatch({ type: 'start', now: Date.now() })} />
  if (s.phase === 'running')
    return <Running code={code} exam={exam} s={s} now={now} dispatch={dispatch} />
  return (
    <Results
      code={code}
      exam={exam}
      s={s}
      dispatch={dispatch}
      auto={justSubmitted}
      onRetake={() => {
        store.reset()
        setJustSubmitted(false)
        setS(store.state)
      }}
    />
  )
}

function Intro({ exam, onStart }: { exam: Exam; onStart: () => void }) {
  const { colors } = useTheme()
  const { wide } = useLayout()
  const n = examItems(exam).length
  const rules =
    'The timer starts when you press Start and keeps running if you leave the app. Answers are marked when you submit, or when time runs out.'
  const sectionText = (sec: Exam['sections'][number]) => {
    const items = sec.items.filter((i) => !i.retired)
    const marks = items.reduce((m, i) => m + itemMarks(sec, i), 0)
    return [
      `${items.length} question${items.length === 1 ? '' : 's'}`,
      `${marks} mark${marks === 1 ? '' : 's'}`,
      sec.minutes ? `about ${sec.minutes} min` : '',
    ]
      .filter(Boolean)
      .join(' · ')
  }
  if (wide)
    return (
      <DeskPage footer={<DeskButton label="Start exam" icon="arrow-right" onPress={onStart} />}>
        <DeskHeader eyebrow={`${exam.durationMin} min · ${n} questions`} title={exam.title} />
        <Text color="textSecondary">{rules}</Text>
        {exam.intro ? <Html html={exam.intro} size="md" /> : null}
        {exam.sections.map((sec) => (
          <DeskCard key={sec.title}>
            <Text variant="bodyMdStrong">{sec.title}</Text>
            <Text variant="bodySm" color="textSecondary">
              {sectionText(sec)}
            </Text>
            {sec.description ? <Html html={sec.description} size="md" /> : null}
          </DeskCard>
        ))}
      </DeskPage>
    )
  return (
    <Screen
      header={<NavHeader title={exam.title} />}
      footer={
        <ActionBar>
          <Button label="Start exam" icon="arrow-right" onPress={onStart} style={styles.flex} />
        </ActionBar>
      }
    >
      <View style={styles.body}>
        <TitleRow eyebrow={`${exam.durationMin} MIN · ${n} QUESTIONS`} title={exam.title} />
        <Text color="textSecondary">{rules}</Text>
        {exam.intro ? <Html html={exam.intro} size="md" /> : null}
        {exam.sections.map((sec) => (
          <View
            key={sec.title}
            style={[
              styles.card,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
            ]}
          >
            <Text variant="bodyMdStrong">{sec.title}</Text>
            <Text variant="bodySm" color="textSecondary">
              {sectionText(sec)}
            </Text>
            {sec.description ? <Html html={sec.description} size="md" /> : null}
          </View>
        ))}
      </View>
    </Screen>
  )
}

type Dispatch = (a: Parameters<ReturnType<typeof createExam>['dispatch']>[0]) => void

/** Section title of each item index. */
function sectionOf(exam: Exam): string[] {
  return exam.sections.flatMap((sec) => sec.items.filter((i) => !i.retired).map(() => sec.title))
}

function Running({
  code,
  exam,
  s,
  now,
  dispatch,
}: {
  code: string
  exam: Exam
  s: ExamState
  now: number
  dispatch: Dispatch
}) {
  const items = useMemo(() => examItems(exam), [exam])
  const scoring = useMemo(() => itemScoring(exam), [exam])
  const sections = useMemo(() => sectionOf(exam), [exam])
  const [confirm, setConfirm] = useState(false)
  const item = items[s.current] as Item
  const left = remainingMs(s, now)
  const answered = Object.keys(s.answers).length
  const unanswered = s.ids.length - answered
  const flagged = s.flagged.includes(item.id)

  const onChange = (a: Answer) => {
    const v = toStored(a)
    const m = mark(item, a)
    dispatch({
      type: 'answer',
      id: item.id,
      points: itemPoints(item, scoring[item.id] ?? 'all', v, m.correct),
      value: v,
    })
  }
  const goto = (i: number) => {
    setConfirm(false)
    dispatch({ type: 'goto', index: i, now: Date.now() })
  }
  const last = s.current === s.ids.length - 1
  const { wide } = useLayout()
  const strip = s.ids.map((id, i) => (
    <Pill
      key={id}
      label={`${i + 1}`}
      icon={s.flagged.includes(id) ? 'flag' : undefined}
      look={i === s.current ? 'correct' : s.answers[id] !== undefined ? 'on' : 'default'}
      onPress={() => goto(i)}
      style={styles.stripPill}
    />
  ))
  const confirmNote = confirm && (
    <View accessibilityRole="alert" style={styles.stack}>
      <Text variant="bodyMdStrong">
        {unanswered
          ? `Submit with ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}?`
          : 'Submit your exam?'}
      </Text>
      <Text color="textSecondary">You can't change answers after submitting.</Text>
    </View>
  )
  const question = (
    <Question
      key={item.id}
      course={code}
      item={item}
      answer={fromStored(item, s.answers[item.id])}
      onChange={onChange}
      seed={hashSeed(`${exam.id}:${item.id}`)}
      multiple={scoring[item.id] === 'grid' ? true : undefined}
      gradeDiagramNow={false}
    />
  )
  const progressLabel = `${answered} of ${s.ids.length} answered`
  const progressValue = s.ids.length ? answered / s.ids.length : 0

  if (wide)
    return (
      <DeskPage>
        <DeskHeader
          eyebrow={sections[s.current]}
          title={`Question ${s.current + 1} of ${s.ids.length}`}
          time={clock(left)}
          urgent={left < 5 * 60_000}
          flagged={flagged}
          onFlag={() => dispatch({ type: 'flag', id: item.id })}
        />
        <DeskProgress label={progressLabel} value={progressValue} />
        <View accessibilityLabel="Questions" style={styles.deskStrip}>
          {strip}
        </View>
        {/* No tutor while the clock runs: the exam is marked as your own work. */}
        <QuestionCard
          actions={
            <DeskActions>
              {confirm ? (
                <>
                  <DeskButton
                    label="Keep going"
                    kind="secondary"
                    onPress={() => setConfirm(false)}
                  />
                  <DeskButton
                    label="Submit"
                    icon="check"
                    onPress={() => dispatch({ type: 'submit', now: Date.now() })}
                  />
                </>
              ) : (
                <>
                  <DeskButton
                    label="Previous"
                    kind="secondary"
                    disabled={s.current === 0}
                    onPress={() => goto(s.current - 1)}
                  />
                  <DeskButton
                    label={last ? 'Finish' : 'Next'}
                    icon={last ? 'check' : 'arrow-right'}
                    onPress={() => (last ? setConfirm(true) : goto(s.current + 1))}
                  />
                </>
              )}
            </DeskActions>
          }
        >
          {confirmNote}
          {question}
        </QuestionCard>
      </DeskPage>
    )

  return (
    <Screen
      header={
        <>
          <NavHeader title={exam.title} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.stripScroll}
            contentContainerStyle={styles.strip}
            accessibilityLabel="Questions"
          >
            {strip}
          </ScrollView>
        </>
      }
      footer={
        <ActionBar>
          {confirm ? (
            <>
              <Button
                label="Keep going"
                kind="secondary"
                onPress={() => setConfirm(false)}
                style={styles.flex}
              />
              <Button
                label="Submit"
                onPress={() => dispatch({ type: 'submit', now: Date.now() })}
                style={styles.flex}
              />
            </>
          ) : (
            <>
              <Button
                label="Previous"
                kind="secondary"
                disabled={s.current === 0}
                onPress={() => goto(s.current - 1)}
                style={styles.flex}
              />
              <Button
                label={last ? 'Finish' : 'Next'}
                icon={last ? null : 'arrow-right'}
                onPress={() => (last ? setConfirm(true) : goto(s.current + 1))}
                style={styles.flex}
              />
            </>
          )}
        </ActionBar>
      }
    >
      <View style={styles.body}>
        <TitleRow
          eyebrow={(sections[s.current] ?? '').toUpperCase()}
          title={`Question ${s.current + 1}`}
          time={clock(left)}
          urgent={left < 5 * 60_000}
        />
        <Progress label={progressLabel} value={progressValue} />
        {confirmNote}
        <View style={styles.flagRow}>
          <Pill
            label={flagged ? 'Flagged for review' : 'Flag for review'}
            icon="flag"
            look={flagged ? 'on' : 'default'}
            role="checkbox"
            checked={flagged}
            onPress={() => dispatch({ type: 'flag', id: item.id })}
          />
        </View>
        {question}
      </View>
    </Screen>
  )
}

function Results({
  code,
  exam,
  s,
  dispatch,
  auto,
  onRetake,
}: {
  code: string
  exam: Exam
  s: ExamState
  dispatch: Dispatch
  /** Regrade short answers straight away. */
  auto: boolean
  onRetake: () => void
}) {
  const openTutor = useOpenTutor()
  const { colors } = useTheme()
  const items = useMemo(() => examItems(exam), [exam])
  const score = scoreExam(exam, s)
  const regrade = useRegrade({ code, items, s, dispatch, auto })
  const [open, setOpen] = useState<number>()
  const spent = s.submittedAt - s.startedAt
  const { wide } = useLayout()

  if (open !== undefined) {
    const item = items[open] as Item
    const stored = fromStored(item, s.answers[item.id])
    const answer: Answer =
      stored.type === 'diagram' ? { ...stored, result: s.feedback?.[item.id] } : stored
    // Diagrams and short answers can be graded after submit, so their points decide.
    const graded = item.type === 'diagram' || item.type === 'short' ? s.points[item.id] : undefined
    const result =
      graded !== undefined
        ? { correct: graded >= 1, points: graded }
        : item.type === 'diagram'
          ? undefined
          : { ...mark(item, answer), points: s.points[item.id] ?? 0 }
    const marks =
      s.answers[item.id] === undefined
        ? 'Not answered'
        : `${Math.round((s.points[item.id] ?? 0) * 100)}% of the marks`
    const lastOpen = open === items.length - 1
    const question = (
      <Question
        key={item.id}
        course={code}
        item={item}
        answer={answer}
        onChange={(a) => {
          // Only diagrams change after submit: the grader's score becomes the item's points.
          if (a.type === 'diagram' && a.result)
            dispatch({ type: 'grade', id: item.id, points: a.result.score, result: a.result })
        }}
        result={result}
        aiFeedback={s.judged?.[item.id]}
        locked={item.type !== 'diagram'}
        seed={hashSeed(`${exam.id}:${item.id}`)}
      />
    )
    if (wide)
      return (
        <DeskPage>
          <DeskHeader
            eyebrow={sectionOf(exam)[open]}
            title={`Question ${open + 1} of ${items.length}`}
          />
          <DeskProgress label={marks} value={(open + 1) / items.length} />
          <QuestionCard
            actions={
              <DeskActions
                onTutor={() =>
                  openTutor({ course: code, item: item.id, about: `Question ${open + 1}` })
                }
              >
                <DeskButton
                  label="Back to results"
                  kind="secondary"
                  onPress={() => setOpen(undefined)}
                />
                <DeskButton
                  label="Previous"
                  kind="secondary"
                  disabled={open === 0}
                  onPress={() => setOpen(open - 1)}
                />
                {!lastOpen && (
                  <DeskButton label="Next" icon="arrow-right" onPress={() => setOpen(open + 1)} />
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
        header={
          <NavHeader
            title={exam.title}
            onBack={() => setOpen(undefined)}
            right={
              <TutorButton
                onPress={() =>
                  openTutor({ course: code, item: item.id, about: `Question ${open + 1}` })
                }
              />
            }
          />
        }
        footer={
          <ActionBar>
            <Button
              label="Previous"
              kind="secondary"
              disabled={open === 0}
              onPress={() => setOpen(open - 1)}
              style={styles.flex}
            />
            <Button
              label={lastOpen ? 'Back to results' : 'Next'}
              icon={lastOpen ? null : 'arrow-right'}
              onPress={() => setOpen(lastOpen ? undefined : open + 1)}
              style={styles.flex}
            />
          </ActionBar>
        }
      >
        <View style={styles.body}>
          <TitleRow
            eyebrow={(sectionOf(exam)[open] ?? '').toUpperCase()}
            title={`Question ${open + 1}`}
          />
          <Text variant="bodySm" color="textSecondary">
            {marks}
          </Text>
          {question}
        </View>
      </Screen>
    )
  }

  const diagrams = items.filter((i) => i.type === 'diagram' && s.points[i.id] === undefined)
  const summary = `${fmt(score.earned)} of ${score.total} marks.${
    diagrams.length
      ? ` ${diagrams.length} diagram${diagrams.length === 1 ? '' : 's'} still to grade: open ${diagrams.length === 1 ? 'it' : 'them'} below and add a photo.`
      : ''
  }`
  const stats = (
    <>
      <StatCard
        label="Score"
        value={`${score.pct}%`}
        icon="trophy"
        tone={score.pct >= 50 ? 'success' : 'danger'}
      />
      <StatCard label="Time" value={clock(spent)} icon="timer" tone="neutral" />
    </>
  )
  const sectionBody = (sec: (typeof score.sections)[number]) => (
    <>
      <View style={styles.row}>
        <Text variant="bodyMdStrong" style={styles.flex}>
          {sec.title}
        </Text>
        <Text variant="labelMd">{`${fmt(sec.earned)} / ${sec.total}`}</Text>
      </View>
      <Text variant="bodySm" color="textMuted">
        {`${clock(sec.spentMs)} spent`}
      </Text>
    </>
  )
  const missed = score.missed.length > 0 && (
    <>
      <Text variant="labelXs" color="textMuted">
        TO GO OVER
      </Text>
      {score.missed.slice(0, 30).map((m) => (
        <HubRow
          key={m.item.id}
          icon={m.item.type === 'diagram' ? 'pencil-simple' : 'target'}
          tone={s.answers[m.item.id] === undefined ? 'neutral' : 'warning'}
          title={`Question ${m.index + 1}`}
          detail={snippet(m.item.type === 'problem' ? m.item.title : m.item.prompt, 80)}
          onPress={() => setOpen(m.index)}
        />
      ))}
    </>
  )
  const regradeLabel = regrade.failed ? 'Try again' : 'Regrade short answers'
  const regradeBody = (regrade.running || regrade.todo > 0) && (
    <View style={styles.regrade}>
      <Text color="textSecondary" accessibilityLiveRegion="polite">
        {regrade.running
          ? `Regrading short answers: ${regrade.done} of ${regrade.total}…`
          : regrade.failed
            ? `Couldn't regrade ${regrade.failed} short answer${regrade.failed === 1 ? '' : 's'}.`
            : `${regrade.todo} short answer${regrade.todo === 1 ? '' : 's'} marked wrong. Claude can check ${regrade.todo === 1 ? 'it' : 'them'} again and give partial marks.`}
      </Text>
      {regrade.running ? null : wide ? (
        <View style={styles.row}>
          <DeskButton label={regradeLabel} kind="secondary" onPress={regrade.start} />
        </View>
      ) : (
        <Button label={regradeLabel} kind="secondary" onPress={regrade.start} />
      )}
    </View>
  )
  if (wide)
    return (
      <DeskPage
        footer={
          <>
            <DeskButton label="Retake" kind="secondary" onPress={onRetake} />
            <DeskButton label="Review answers" icon="arrow-right" onPress={() => setOpen(0)} />
          </>
        }
      >
        <DeskHeader
          eyebrow={s.autoSubmitted ? "Time's up" : 'Submitted'}
          title={`${exam.title} · Your result`}
        />
        <View style={styles.deskStats}>{stats}</View>
        <Text color="textSecondary">{summary}</Text>
        {regradeBody && <DeskCard>{regradeBody}</DeskCard>}
        {score.sections.map((sec) => (
          <DeskCard key={sec.title}>{sectionBody(sec)}</DeskCard>
        ))}
        {missed && <View style={styles.deskList}>{missed}</View>}
      </DeskPage>
    )
  return (
    <Screen
      header={<NavHeader title={exam.title} />}
      footer={
        <ActionBar>
          <Button label="Retake" kind="secondary" onPress={onRetake} style={styles.flex} />
          <Button
            label="Review answers"
            icon="arrow-right"
            onPress={() => setOpen(0)}
            style={styles.flex}
          />
        </ActionBar>
      }
    >
      <View style={styles.body}>
        <TitleRow eyebrow={s.autoSubmitted ? "TIME'S UP" : 'SUBMITTED'} title="Your result" />
        <View style={styles.stats}>{stats}</View>
        <Text color="textSecondary">{summary}</Text>
        {regradeBody && (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
            ]}
          >
            {regradeBody}
          </View>
        )}
        {score.sections.map((sec) => (
          <View
            key={sec.title}
            style={[
              styles.card,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
            ]}
          >
            {sectionBody(sec)}
          </View>
        ))}
        {missed}
      </View>
    </Screen>
  )
}

const fmt = (n: number) => String(Math.round(n * 10) / 10)

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: space[20], paddingTop: space[12], paddingBottom: space[24], gap: 14 },
  stack: { gap: space[4] },
  card: { gap: space[4], padding: space[12], borderWidth: 1, borderRadius: radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  regrade: { gap: space[12] },
  stats: { flexDirection: 'row', gap: space[12] },
  stripScroll: { flexGrow: 0, flexShrink: 0 },
  strip: {
    gap: space[8],
    paddingHorizontal: space[20],
    paddingBottom: space[8],
    alignItems: 'center',
  },
  stripPill: { minWidth: 44, justifyContent: 'center' },
  flagRow: { flexDirection: 'row' },
  deskStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  deskStats: { flexDirection: 'row', gap: space[16] },
  deskList: { gap: space[12] },
})
