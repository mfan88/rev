/**
 * Study pack jobs (Linear POO-115): what happened to each upload. A job copies the files into the
 * course folder, runs the content agents on the ZimaBoard and publishes the pack. Rows refresh
 * while something is building; a row's log streams live from the server.
 */
import type { Job } from '@review/api'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Badge, NavHeader, Screen, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { useClient } from '@/lib/session-context'
import { spacedCode } from '@/screens/home/courses'
import { radius, space } from '@/theme/tokens'
import { detail, filesLabel, isActive, STATUS } from './model'

/** Keeps the last part of a long log; the full log stays on the server. */
const MAX_LOG = 40_000

function useJobs(course?: string) {
  const client = useClient()
  const [jobs, setJobs] = useState<Job[]>()
  const [error, setError] = useState<string>()
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const ctl = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    client.jobs(course, ctl.signal).then(
      ({ jobs }) => {
        setJobs(jobs)
        setError(undefined)
        timer = setTimeout(() => setTick((t) => t + 1), jobs.some(isActive) ? 5000 : 30_000)
      },
      (e: unknown) => {
        if (ctl.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Could not load jobs')
        timer = setTimeout(() => setTick((t) => t + 1), 30_000)
      },
    )
    return () => {
      ctl.abort()
      clearTimeout(timer)
    }
  }, [client, course, tick])
  return { jobs, error, refresh: () => setTick((t) => t + 1) }
}

function JobLog({ id }: { id: string }) {
  const client = useClient()
  const { colors } = useTheme()
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => {
    const ctl = new AbortController()
    setText('')
    client
      .followJob(
        id,
        { log: (t) => setText((s) => (s + t).slice(-MAX_LOG)), job: () => undefined },
        ctl.signal,
      )
      .catch((e: unknown) => {
        if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : 'Log unavailable')
      })
    return () => ctl.abort()
  }, [client, id])
  return (
    <ScrollView
      ref={scroll}
      style={[styles.log, { backgroundColor: colors.codeBg }]}
      contentContainerStyle={styles.logBody}
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
    >
      <Text variant="codeMd" style={{ color: colors.codeText }} selectable>
        {text || (error ? `Log unavailable: ${error}` : 'Waiting for output…')}
      </Text>
    </ScrollView>
  )
}

function JobRow({ job, onRetry }: { job: Job; onRetry: () => Promise<void> }) {
  const { colors } = useTheme()
  const [open, setOpen] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const s = STATUS[job.status]
  const canRetry = job.status === 'failed' || job.status === 'paused'
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
      ]}
    >
      <View style={styles.head}>
        <Text variant="codeSm" color="textSecondary">
          {spacedCode(job.course)}
        </Text>
        <Badge label={s.label} tone={s.tone} />
        {job.status === 'running' && <ActivityIndicator size="small" />}
      </View>
      <Text variant="bodyMdStrong" numberOfLines={2}>
        {filesLabel(job.files)}
      </Text>
      <Text variant="bodySm" color={job.status === 'failed' ? 'dangerDefault' : 'textSecondary'}>
        {detail(job, Date.now())}
      </Text>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen((o) => !o)}
          style={({ pressed }) => [
            styles.action,
            { borderColor: colors.borderStrong },
            pressed && { backgroundColor: colors.bgSubtle },
          ]}
        >
          <Text variant="labelMd">{open ? 'Hide log' : 'Show log'}</Text>
        </Pressable>
        {canRetry && (
          <Pressable
            accessibilityRole="button"
            disabled={retrying}
            onPress={async () => {
              setRetrying(true)
              await onRetry().finally(() => setRetrying(false))
            }}
            style={({ pressed }) => [
              styles.action,
              {
                borderColor: colors.brandPrimary,
                backgroundColor: pressed ? colors.brandSubtle : 'transparent',
              },
            ]}
          >
            <Text variant="labelMd" color="brandOnSubtle">
              {retrying ? 'Queuing…' : 'Try again'}
            </Text>
          </Pressable>
        )}
      </View>
      {open && <JobLog id={job.id} />}
    </View>
  )
}

export function Jobs({ course }: { course?: string }) {
  const client = useClient()
  const { jobs, error, refresh } = useJobs(course)
  return (
    <Screen header={<NavHeader title="Study pack jobs" />} contentStyle={styles.content}>
      <Text variant="bodySm" color="textSecondary">
        New material from D2L is turned into notes, cards and practice on the server, then published
        to every device. This usually takes 10 to 40 minutes.
      </Text>
      {!jobs && !error && <ActivityIndicator />}
      {error && <Text color="dangerDefault">{error}</Text>}
      {jobs?.length === 0 && (
        <Text color="textMuted">Nothing yet. Jobs start when new material appears on D2L.</Text>
      )}
      {jobs?.map((j) => (
        <JobRow
          key={j.id}
          job={j}
          onRetry={async () => {
            await client.retryJob(j.id).catch(() => undefined)
            refresh()
          }}
        />
      ))}
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { padding: space[16], gap: space[12] },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space[16], gap: space[8] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  actions: { flexDirection: 'row', gap: space[8], marginTop: space[4] },
  action: {
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: space[12],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  log: { maxHeight: 320, borderRadius: radius.md },
  logBody: { padding: space[12] },
})
