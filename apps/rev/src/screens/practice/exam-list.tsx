/**
 * Course · Exam: the course's published exams with the state of your attempt, and seeded mock
 * exams drawn from each final-exam bank (as in the web app's RandomMocks): pick a difficulty
 * mix, start a new mock or open one by its code, and see the mocks you've made.
 */
import type { Client } from '@review/api'
import type { Bank, Exam } from '@review/schema'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, NavHeader, Screen, SegmentedControl, Text } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { loadBank, loadExam, loadManifest } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { CourseMode } from '@/screens/learn/course-mode'
import { useOpenTutor } from '@/screens/tutor/open'
import { space } from '@/theme/tokens'
import { courseTitle } from './decks'
import { DeskButton, DeskHeader, DeskPage } from './desktop'
import { examStore } from './exam-store'
import { type AttemptStatus, attemptStatus } from './lib/exam'
import {
  buildMock,
  flattenSections,
  forgetMock,
  listMocks,
  mockStateKey,
  mocksKey,
  newSeed,
  parseSeed,
  rememberMock,
  topicMap,
} from './lib/mock'
import { HubRow, TutorButton } from './parts'
import { Field } from './questions/basic'

const examKey = (code: string, id: string) => `exam:${code}:${id}`
const mixKey = (code: string, bank: string) => `mix:${code}:${bank}`

async function loadAll(client: Client, code: string) {
  const manifest = await loadManifest(client, code)
  const [exams, banks] = await Promise.all([
    Promise.all(manifest.exams.map((e) => loadExam(client, code, e.id).catch(() => undefined))),
    Promise.all(
      (manifest.banks ?? []).map((b) => loadBank(client, code, b.id).catch(() => undefined)),
    ),
  ])
  return {
    manifest,
    exams: exams.filter((e): e is Exam => !!e),
    banks: banks.filter((b): b is Bank => !!b),
  }
}

const statusText = (s: AttemptStatus) =>
  s.kind === 'done'
    ? `Done · ${s.pct}% (${round1(s.earned)} / ${s.total})`
    : s.kind === 'running'
      ? 'In progress'
      : undefined
const round1 = (n: number) => Math.round(n * 10) / 10

export function ExamList({ code }: { code: string }) {
  const openTutor = useOpenTutor()
  const client = useClient()
  const data = useRequest(() => loadAll(client, code), [client, code])
  // Bumped when the screen comes back into view, so attempt states are re-read.
  const [tick, setTick] = useState(0)
  useFocusEffect(useCallback(() => setTick((n) => n + 1), []))
  const d = data.data
  const ready = useRequest(async () => {
    if (!d) return false
    const keys = [
      ...d.exams.map((e) => examKey(code, e.id)),
      ...d.banks.flatMap((b) => [mocksKey(code, b.id), mixKey(code, b.id)]),
    ]
    const s = await examStore.preload(keys)
    // Saved mocks' attempt keys depend on the list just read.
    const more = d.banks.flatMap((b) =>
      listMocks(s, code, b.id).map((m) =>
        mockStateKey(code, { id: mockId(b, m.seed, m.mix) } as Exam),
      ),
    )
    await examStore.preload(more)
    return true
  }, [d, code, tick])
  const { wide } = useLayout()

  const body =
    !d || !ready.data ? (
      data.error ? (
        <>
          <Text color="dangerDefault">{`Couldn't load exams: ${data.error.message}`}</Text>
          {wide ? (
            <View style={styles.deskStart}>
              <DeskButton label="Try again" kind="secondary" onPress={data.reload} />
            </View>
          ) : (
            <Button label="Try again" kind="secondary" onPress={data.reload} />
          )}
        </>
      ) : (
        <Text color="textMuted">Loading…</Text>
      )
    ) : (
      <>
        {d.exams.length > 0 && (
          <View style={styles.group}>
            <Text variant="labelXs" color="textMuted">
              EXAMS
            </Text>
            {d.exams.map((e) => {
              const st = attemptStatus(e, examStore.storage, examKey(code, e.id))
              return (
                <HubRow
                  key={e.id}
                  icon="exam"
                  tone={st.kind === 'done' ? 'success' : 'brand'}
                  title={e.title}
                  detail={statusText(st) ?? `${e.durationMin} min · ${count(e)} questions`}
                  onPress={() =>
                    router.push({
                      pathname: '/course/[code]/exam/[id]',
                      params: { code, id: e.id },
                    })
                  }
                />
              )
            })}
          </View>
        )}
        {d.banks.map((b) => (
          <Mocks key={b.id} code={code} bank={b} manifest={d.manifest} wide={wide} />
        ))}
        {d.exams.length === 0 && d.banks.length === 0 && (
          <Text color="textMuted">This course has no exams yet.</Text>
        )}
      </>
    )

  if (wide)
    return (
      <DeskPage>
        <DeskHeader eyebrow={courseTitle(code, d?.manifest)} title="Exams and mock exams" />
        <View style={styles.deskBody}>{body}</View>
      </DeskPage>
    )

  return (
    <Screen
      header={
        <>
          <NavHeader
            title={courseTitle(code, d?.manifest)}
            right={<TutorButton onPress={() => openTutor({ course: code })} />}
          />
          <CourseMode code={code} mode="exam" />
        </>
      }
    >
      <View style={styles.body}>{body}</View>
    </Screen>
  )
}

const count = (e: Exam) =>
  e.sections.reduce((n, s) => n + s.items.filter((i) => !i.retired).length, 0)

/** The id `buildMock` gives a mock, without drawing it. */
const mockId = (bank: Bank, seed: string, mix?: string) =>
  mix && bank.mixes?.some((m) => m.id === mix)
    ? `${bank.id}-${mix}-mock-${seed}`
    : `${bank.id}-mock-${seed}`

function Mocks({
  code,
  bank,
  manifest,
  wide,
}: {
  code: string
  bank: Bank
  manifest: Awaited<ReturnType<typeof loadManifest>>
  wide: boolean
}) {
  const s = examStore.storage
  const mixes = bank.mixes ?? []
  const [mix, setMix] = useState<string | undefined>(() => {
    const saved = s.getItem(mixKey(code, bank.id))
    if (saved && mixes.some((m) => m.id === saved)) return saved
    return (mixes.find((m) => m.id === 'mixed') ?? mixes[0])?.id
  })
  const [mocks, setMocks] = useState(() => listMocks(s, code, bank.id))
  const [typed, setTyped] = useState('')
  const seed = parseSeed(typed)

  const open = (sd: string, m = mix) => {
    setMocks(rememberMock(s, code, bank.id, sd, m))
    router.push({
      pathname: '/course/[code]/exam/mock',
      params: { code, bank: bank.id, seed: sd, ...(m ? { mix: m } : {}) },
    })
  }
  const order = flattenSections(manifest.sections)
  const topics = topicMap(manifest.sections)
  const live = (sec: Bank['sections'][number]) => sec.items.filter((i) => !i.retired).length
  const marks = bank.sections.reduce((n, sec) => n + Math.min(sec.draw, live(sec)) * sec.marks, 0)

  return (
    <View style={styles.group}>
      <Text variant="labelXs" color="textMuted">
        {`${bank.title.toUpperCase()} · MOCK EXAMS`}
      </Text>
      <Text color="textSecondary">
        {`A fresh draw from the question bank each time: ${bank.durationMin} min, ${marks} marks. The same code always gives the same mock.`}
      </Text>
      {mixes.length > 1 && (
        <SegmentedControl
          options={mixes.map((m) => ({ value: m.id, label: m.label }))}
          value={mix ?? ''}
          onChange={(id) => {
            setMix(id)
            s.setItem(mixKey(code, bank.id), id)
          }}
        />
      )}
      {mix && mixes.find((m) => m.id === mix)?.description ? (
        <Text variant="bodySm" color="textMuted">
          {mixes.find((m) => m.id === mix)?.description}
        </Text>
      ) : null}
      {wide ? (
        <View style={styles.deskStart}>
          <DeskButton label="New mock exam" icon="arrow-right" onPress={() => open(newSeed())} />
        </View>
      ) : (
        <Button label="New mock exam" icon="arrow-right" onPress={() => open(newSeed())} />
      )}
      <View style={styles.codeRow}>
        <View style={styles.flex}>
          <Field
            compact
            label="Mock code"
            placeholder="Have a code? e.g. k3x9qa"
            value={typed}
            onChange={setTyped}
            onSubmit={() => seed && open(seed)}
          />
        </View>
        {wide ? (
          <DeskButton
            label="Open"
            kind="secondary"
            disabled={!seed}
            onPress={() => seed && open(seed)}
          />
        ) : (
          <Button
            label="Open"
            kind="secondary"
            disabled={!seed}
            onPress={() => seed && open(seed)}
          />
        )}
      </View>
      {mocks.map((m) => {
        const label = mixes.find((x) => x.id === m.mix)?.label
        const known = !m.mix || mixes.some((x) => x.id === m.mix)
        const st = known
          ? attemptStatus(
              buildMock(bank, m.seed, order, m.mix, m.mix ? topics : undefined),
              s,
              mockStateKey(code, { id: mockId(bank, m.seed, m.mix) } as Exam),
            )
          : undefined
        return (
          <View key={`${m.mix ?? ''}/${m.seed}`} style={styles.mockRow}>
            <View style={styles.flex}>
              <HubRow
                icon="clock-countdown"
                tone={st?.kind === 'done' ? 'success' : 'neutral'}
                title={`Mock ${m.seed.toUpperCase()}${label ? ` · ${label}` : ''}`}
                detail={(st && statusText(st)) ?? (known ? 'Not started' : 'This mix is gone')}
                onPress={() => known && open(m.seed, m.mix)}
              />
            </View>
            {wide ? (
              <DeskButton
                label="Remove"
                kind="secondary"
                onPress={() => setMocks(forgetMock(s, code, bank.id, m.seed, m.mix))}
              />
            ) : (
              <Button
                label="Remove"
                kind="secondary"
                onPress={() => setMocks(forgetMock(s, code, bank.id, m.seed, m.mix))}
              />
            )}
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: space[20], paddingTop: space[12], gap: space[16] },
  group: { gap: space[12] },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  mockRow: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  deskBody: { gap: space[24] },
  deskStart: { flexDirection: 'row' },
})
