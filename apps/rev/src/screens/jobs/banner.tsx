/**
 * Home's study pack banner: a job still building, or one published or failed in the last day,
 * until dismissed. This is the in-app notice that new material is ready. Taps open /jobs.
 */
import type { Job } from '@review/api'
import { type Href, router } from 'expo-router'
import { useEffect, useState } from 'react'
import { AppState, Pressable, StyleSheet, View } from 'react-native'
import { Icon, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { useClient } from '@/lib/session-context'
import { readJson, writeJson } from '@/lib/storage'
import { spacedCode } from '@/screens/home/courses'
import { radius, space, tones } from '@/theme/tokens'
import { bannerJob, detail, isActive, STATUS } from './model'

const DISMISSED = 'jobs.dismissed'

export function JobsBanner() {
  const client = useClient()
  const { colors } = useTheme()
  const [jobs, setJobs] = useState<Job[]>([])
  const [dismissed, setDismissed] = useState<string[]>([])
  const [tick, setTick] = useState(0)

  useEffect(() => {
    readJson<string[]>(DISMISSED, []).then(setDismissed)
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setTick((t) => t + 1))
    return () => sub.remove()
  }, [])
  useEffect(() => {
    const ctl = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    client.jobs(undefined, ctl.signal).then(
      ({ jobs }) => {
        setJobs(jobs)
        if (jobs.some(isActive)) timer = setTimeout(() => setTick((t) => t + 1), 15_000)
      },
      // An older server has no /jobs, or the network dropped: show what we had, try again later.
      () => {
        if (!ctl.signal.aborted) timer = setTimeout(() => setTick((t) => t + 1), 60_000)
      },
    )
    return () => {
      ctl.abort()
      clearTimeout(timer)
    }
  }, [client, tick])

  const job = bannerJob(jobs, dismissed, Date.now())
  if (!job) return null
  const tone = tones[STATUS[job.status].tone]
  const title =
    job.status === 'done'
      ? `New study material in ${spacedCode(job.course)}`
      : job.status === 'failed'
        ? `Could not build ${spacedCode(job.course)} material`
        : `Building ${spacedCode(job.course)} material`
  const dismiss = () => {
    const next = [job.id, ...dismissed].slice(0, 50)
    setDismissed(next)
    writeJson(DISMISSED, next)
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/jobs' as Href)}
      style={[styles.root, { backgroundColor: colors[tone.bg] }]}
    >
      <View style={styles.text}>
        <Text variant="bodyMdStrong" color={tone.fg}>
          {title}
        </Text>
        <Text variant="bodySm" color="textSecondary" numberOfLines={2}>
          {detail(job, Date.now())}
        </Text>
      </View>
      {isActive(job) || job.status === 'paused' ? (
        <Icon name="caret-right" size={18} color="textSecondary" />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          hitSlop={8}
          onPress={dismiss}
        >
          <Icon name="x" size={18} color="textSecondary" />
        </Pressable>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[16],
    borderRadius: radius.lg,
  },
  text: { flex: 1, gap: 2 },
})
