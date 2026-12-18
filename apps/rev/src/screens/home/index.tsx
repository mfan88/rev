/**
 * 01 · Home (Figma 9:2): greeting with the finals countdown, pinned courses, this week's exams,
 * then every course by term. Long-press a course to pin it. Search and the AI tutor float on top.
 */
import type { Manifest } from '@review/schema'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import {
  CourseRow,
  FloatingButton,
  IconButton,
  Screen,
  SectionHeader,
  Text,
  Wordmark,
} from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { loadIndex, loadManifest } from '@/lib/packs'
import { progress } from '@/lib/progress'
import { useClient } from '@/lib/session-context'
import { firstSyncLine, useContentStatus } from '@/lib/use-content-status'
import { useRequest } from '@/lib/use-request'
import { JobsBanner } from '@/screens/jobs/banner'
import { space } from '@/theme/tokens'
import {
  daysToFinal,
  type Finals,
  finalLabel,
  finalWhere,
  greetingLine,
  groupCourses,
  type HomeCourse,
  lookOf,
  type Mastery,
  masteryLabel,
  masteryOf,
  OWNER,
  spacedCode,
} from './courses'
import { useFinals } from './use-finals'
import { usePins } from './use-pins'

/** Third line of a row: the final's date when known, else what the pack holds. */
function metaOf(
  c: HomeCourse,
  now: Date,
  longAnswers: boolean,
  m: Mastery | null,
  finals: Finals,
): string {
  const d = daysToFinal(c.code, now, finals)
  if (d !== null && d >= 0) {
    const where = finalWhere(c.code, finals)
    const soon = d === 0 ? 'Final today' : d === 1 ? 'Final tomorrow' : null
    const when = soon
      ? [soon, where].filter(Boolean).join(' · ')
      : (finalLabel(c.code, finals) ?? '')
    return m?.due ? `${when} · ${m.due} due` : when
  }
  if (m) return masteryLabel(m)
  if (longAnswers) return 'Predicted long answers ready'
  const parts = [`${c.counts.sections} sections`]
  if (c.counts.practice) parts.push(`${c.counts.practice} practice`)
  return parts.join(' · ')
}

const hasPredicted = (m?: Manifest) => !!m?.exams.some((e) => /predicted/i.test(e.title))

/** Review progress per course from the progress store; syncs once and follows later reviews. */
function useMastery(courses: HomeCourse[], now: Date) {
  const client = useClient()
  const [out, setOut] = useState<Record<string, Mastery | null>>({})
  useEffect(() => {
    if (!courses.length) return
    let live = true
    const read = async () => {
      const entries = await Promise.all(
        courses.map(async (c) => {
          const states = await progress.cardStates(c.code)
          return [c.code, masteryOf(states, c.counts.practice, now.getTime())] as const
        }),
      )
      if (live) setOut(Object.fromEntries(entries))
    }
    void read()
    void progress.sync(client)
    const off = progress.subscribe(() => void read())
    return () => {
      live = false
      off()
    }
  }, [courses, client, now])
  return out
}

export function Home() {
  const { wide } = useLayout()
  const client = useClient()
  const { pins, toggle } = usePins()
  const content = useContentStatus()
  const saving = firstSyncLine(content)
  const data = useRequest(async () => {
    const index = await loadIndex(client)
    const manifests = await Promise.all(
      index.courses.map((c) => loadManifest(client, c.code).catch(() => undefined)),
    )
    return index.courses.map((c, i) => ({ ...c, term: manifests[i]?.term, manifest: manifests[i] }))
    // A completed sync may have brought new courses: read again.
  }, [client, content.synced])
  const { finals, now } = useFinals()
  const mastery = useMastery(data.data ?? [], now)
  const courses = data.data ?? []
  const sections = useMemo(
    () => groupCourses(courses, pins, now, finals),
    [courses, pins, now, finals],
  )
  const tutorCourse = pins[0] ?? sections[0]?.courses[0]?.code

  return (
    <Screen
      // On the Mac the sidebar has the wordmark and Grades, so Home has no header there.
      header={
        !wide && (
          <View style={styles.top}>
            <Wordmark />
            <IconButton
              kind="surface"
              icon="chart-bar"
              label="Grades"
              onPress={() => router.push('/grades')}
            />
          </View>
        )
      }
      // The Mac has search (⌘K, sidebar) and the assistant panel instead of floating buttons.
      overlay={
        !wide && (
          <>
            <FloatingButton
              kind="surface"
              icon="magnifying-glass"
              label="Search all courses"
              onPress={() => router.push('/search')}
            />
            <FloatingButton
              label="Ask the tutor"
              onPress={() =>
                tutorCourse && router.push({ pathname: '/tutor', params: { course: tutorCourse } })
              }
            />
          </>
        )
      }
      contentStyle={wide ? styles.contentWide : styles.content}
    >
      <View style={styles.greeting}>
        <Text color="textSecondary">
          {greetingLine(
            now,
            courses.map((c) => c.code),
            finals,
          )}
        </Text>
        <Text variant="h1">Keep going, {OWNER}</Text>
      </View>
      <JobsBanner />
      {saving && (
        <Text variant="bodySm" color="textMuted" style={styles.pad}>
          {saving}
        </Text>
      )}
      {data.loading && !data.data && <ActivityIndicator style={styles.pad} />}
      {data.error && (
        <Text color="dangerDefault" style={styles.pad}>
          {data.error.message}
        </Text>
      )}
      {sections.map((s) => (
        <View key={s.title}>
          <SectionHeader title={s.title} />
          {s.courses.map((c) => {
            const look = lookOf(c)
            const course = courses.find((x) => x.code === c.code)
            return (
              <CourseRow
                key={c.code}
                title={look.short}
                detail={spacedCode(c.code)}
                meta={metaOf(
                  c,
                  now,
                  hasPredicted(course?.manifest),
                  mastery[c.code] ?? null,
                  finals,
                )}
                icon={look.icon}
                tone={look.tone}
                pinned={pins.includes(c.code)}
                onPress={() =>
                  router.push({ pathname: '/course/[code]', params: { code: c.code } })
                }
                onLongPress={() => toggle(c.code)}
              />
            )
          })}
        </View>
      ))}
      {!!courses.length && (
        <Text variant="bodySm" color="textMuted" style={styles.hint}>
          Long-press a course to pin it.
        </Text>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  top: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[20],
  },
  content: { paddingBottom: 120 },
  // No header on the Mac: give the greeting the room the header used to.
  contentWide: { paddingTop: space[24], paddingBottom: 40 },
  greeting: {
    paddingHorizontal: space[20],
    paddingTop: space[8],
    paddingBottom: space[12],
    gap: 4,
  },
  pad: { paddingHorizontal: space[20], paddingVertical: space[12] },
  hint: { paddingHorizontal: space[20], paddingTop: space[16] },
})
