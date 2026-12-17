/**
 * Practice home for a course: the practice round, flashcards with due counts, the diagram deck,
 * one row per final-exam bank section, and a way into exams and mocks.
 */
import type { Client } from '@review/api'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, FloatingButton, NavHeader, Screen, Text } from '@/components'
import { liveItems, loadBank, loadDeck, loadManifest } from '@/lib/packs'
import { pickDue, progress } from '@/lib/progress'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { CourseMode } from '@/screens/learn/course-mode'
import { space } from '@/theme/tokens'
import { courseTitle, sectionDeck } from './decks'
import { htmlToText } from './lib/text'
import { HubRow } from './parts'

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
  const client = useClient()
  const hub = useRequest(() => loadHub(client, code), [client, code])
  const [due, setDue] = useState<number>()

  useEffect(() => {
    const cards = hub.data?.cards
    if (!cards) return
    let live = true
    const count = () =>
      progress.cardStates(code).then((s) => {
        if (live) setDue(pickDue(s, cards, Date.now()).filter((i) => s.has(i.id)).length)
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
  const go = (deck: string) =>
    router.push({ pathname: '/course/[code]/practice', params: { code, deck } })
  return (
    <Screen
      header={
        <>
          <NavHeader title={courseTitle(code, d?.manifest)} />
          <CourseMode code={code} mode="practice" />
        </>
      }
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
        {!d ? (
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
                badge={due ? `${due} due` : undefined}
                onPress={() => router.push({ pathname: '/course/[code]/cards', params: { code } })}
              />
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
        )}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[12], gap: space[12] },
  group: { gap: space[12], paddingTop: space[8] },
})
