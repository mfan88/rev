/**
 * Practice home for a course: the practice round and flashcards with due counts (each also one
 * row per unit), the diagram deck, one row per final-exam bank section, and a way into exams and mocks. On a wide window it is a
 * desktop page (the shell has the course and mode switch) and also lists flagged questions.
 */
import type { Client } from '@review/api'
import { router } from 'expo-router'
import { type ReactNode, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, NavHeader, Screen, Text } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { liveItems, loadBank, loadDeck, loadManifest } from '@/lib/packs'
import { pickDue, progress } from '@/lib/progress'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { CourseMode } from '@/screens/learn/course-mode'
import { useOpenTutor } from '@/screens/tutor/open'
import { space } from '@/theme/tokens'
import { courseTitle, sectionDeck, unitDeck } from './decks'
import { DeskHeader, DeskPage } from './desktop'
import { liveFlags } from './lib/flags'
import { htmlToText, itemsByUnit, snippet, unitName } from './lib/text'
import { HubRow, TutorButton } from './parts'
import { useFlags } from './use-flags'

async function loadHub(client: Client, code: string) {
  const manifest = await loadManifest(client, code)
  const none = { version: 1 as const, items: [] }
  const [practice, cards, diagrams, banks] = await Promise.all([
    manifest.has.practice ? loadDeck(client, code, 'practice').catch(() => none) : none,
    manifest.has.cards ? loadDeck(client, code, 'cards').catch(() => none) : none,
    manifest.has.diagrams ? loadDeck(client, code, 'diagrams').catch(() => none) : none,
    Promise.all(
      (manifest.banks ?? []).map((b) => loadBank(client, code, b.id).catch(() => undefined)),
    ),
  ])
  return {
    manifest,
    practice: liveItems(practice),
    cards: liveItems(cards),
    diagrams: liveItems(diagrams),
    banks: banks.filter((b) => b !== undefined),
  }
}

export function PracticeHub({ code }: { code: string }) {
  const openTutor = useOpenTutor()
  const client = useClient()
  const hub = useRequest(() => loadHub(client, code), [client, code])
  /** Ids of the cards due now (seen before and past their due time). */
  const [dueIds, setDueIds] = useState<Set<string>>()
  const { wide } = useLayout()
  const { flags } = useFlags(code)

  useEffect(() => {
    const cards = hub.data?.cards
    if (!cards) return
    let live = true
    const count = () =>
      progress.cardStates(code).then((s) => {
        if (!live) return
        const due = pickDue(s, cards, Date.now()).filter((i) => s.has(i.id))
        setDueIds(new Set(due.map((i) => i.id)))
      })
    void count()
    void progress.sync(client).then(count)
    const off = progress.subscribe(() => void count())
    return () => {
      live = false
      off()
    }
  }, [hub.data, code, client])

  const d = hub.data
  const dueBadge = (ids: { id: string }[]) => {
    const n = dueIds ? ids.filter((i) => dueIds.has(i.id)).length : 0
    return n ? `${n} due` : undefined
  }
  const cardUnits = d ? itemsByUnit(d.manifest, d.cards) : []
  const questionUnits = d ? itemsByUnit(d.manifest, d.practice) : []
  const go = (deck: string) =>
    router.push({ pathname: '/course/[code]/practice', params: { code, deck } })
  const flagged =
    d && wide
      ? liveFlags(
          flags,
          d.practice.map((i) => i.id),
        )
      : []
  const byId = new Map(d?.practice.map((i) => [i.id, i]))
  const frame = (body: ReactNode) =>
    wide ? (
      <DeskPage>
        <DeskHeader eyebrow={courseTitle(code, d?.manifest)} title="Practice" />
        <View style={styles.deskBody}>{body}</View>
      </DeskPage>
    ) : (
      <Screen
        header={
          <>
            <NavHeader
              title={courseTitle(code, d?.manifest)}
              right={<TutorButton onPress={() => openTutor({ course: code })} />}
            />
            <CourseMode code={code} mode="practice" />
          </>
        }
      >
        <View style={styles.body}>{body}</View>
      </Screen>
    )
  return frame(
    !d ? (
      hub.error ? (
        <>
          <Text color="dangerDefault">{`Couldn't load practice: ${hub.error.message}`}</Text>
          <Button label="Try again" kind="secondary" onPress={hub.reload} />
        </>
      ) : (
        <Text color="textMuted">Loading…</Text>
      )
    ) : (
      <>
        {flagged.length > 0 && (
          <View style={styles.flagged}>
            <Text variant="labelXs" color="textMuted">
              FLAGGED
            </Text>
            {flagged.map((id) => (
              <HubRow
                key={id}
                icon="flag"
                tone="accent"
                title={snippet(byId.get(id)?.prompt ?? id, 80)}
                detail="Flagged for another look"
                onPress={() =>
                  router.push({
                    pathname: '/course/[code]/practice',
                    params: { code, deck: 'practice', item: id },
                  })
                }
              />
            ))}
          </View>
        )}
        <Text variant="labelXs" color="textMuted">
          PRACTICE
        </Text>
        {d.practice.length > 0 && (
          <HubRow
            icon="list-checks"
            title="Practice questions"
            detail={`${d.practice.length} questions, checked as you go. Misses come back until you clear them.`}
            onPress={() => go('practice')}
          />
        )}
        {d.cards.length > 0 && (
          <HubRow
            icon="cards"
            tone="accent"
            title="Flashcards"
            detail={`${d.cards.length} cards, spaced so each comes back just before you'd forget it.`}
            badge={dueBadge(d.cards)}
            onPress={() => router.push({ pathname: '/course/[code]/cards', params: { code } })}
          />
        )}
        {questionUnits.length > 1 && (
          <View style={styles.group}>
            <Text variant="labelXs" color="textMuted">
              PRACTICE QUESTIONS · BY UNIT
            </Text>
            {questionUnits.map((u) => (
              <HubRow
                key={u.id}
                icon="list-checks"
                tone="neutral"
                title={unitName(u)}
                detail={`All ${u.items.length} question${u.items.length === 1 ? '' : 's'} in this unit`}
                onPress={() => go(unitDeck(u.id))}
              />
            ))}
          </View>
        )}
        {cardUnits.length > 1 && (
          <View style={styles.group}>
            <Text variant="labelXs" color="textMuted">
              FLASHCARDS · BY UNIT
            </Text>
            {cardUnits.map((u) => (
              <HubRow
                key={u.id}
                icon="cards"
                tone="neutral"
                title={unitName(u)}
                detail={`All ${u.items.length} card${u.items.length === 1 ? '' : 's'}, at your own pace`}
                badge={dueBadge(u.items)}
                onPress={() =>
                  router.push({ pathname: '/course/[code]/cards', params: { code, unit: u.id } })
                }
              />
            ))}
          </View>
        )}
        {d.diagrams.length > 0 && (
          <HubRow
            icon="pencil-simple"
            tone="success"
            title="Diagrams"
            detail={`${d.diagrams.length} to draw on paper and photograph for grading.`}
            onPress={() => go('diagrams')}
          />
        )}
        {d.banks.map((bank) =>
          bank.sections.length > 1 ? (
            <View key={bank.id} style={styles.group}>
              <Text variant="labelXs" color="textMuted">
                {`${bank.title.toUpperCase()} · BY SECTION`}
              </Text>
              {bank.sections.map((s) => (
                <HubRow
                  key={s.id}
                  icon="exam"
                  tone="neutral"
                  title={s.title}
                  detail={
                    s.description
                      ? htmlToText(s.description)
                      : `${s.items.filter((i) => !i.retired).length} questions`
                  }
                  onPress={() => go(sectionDeck(bank.id, s.id))}
                />
              ))}
            </View>
          ) : null,
        )}
        {(d.manifest.exams.length > 0 || d.banks.length > 0) && (
          <View style={styles.group}>
            <Text variant="labelXs" color="textMuted">
              EXAMS
            </Text>
            <HubRow
              icon="clock-countdown"
              tone="warning"
              title="Exams and mock exams"
              detail="Timed, marked at the end, the way the real one runs."
              onPress={() => router.push({ pathname: '/course/[code]/exam', params: { code } })}
            />
          </View>
        )}
      </>
    ),
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[12], gap: space[12] },
  group: { gap: space[12], paddingTop: space[8] },
  deskBody: { gap: space[12] },
  flagged: { gap: space[12], paddingBottom: space[8] },
})
