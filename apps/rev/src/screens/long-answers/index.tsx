/**
 * 05 · Course · Long answers (Figma 12:354): the written questions with model answers, from the
 * pack's exams (diagram items with a `solution`). Predicted ones come first with an accent badge.
 * The model answer stays hidden until asked for, so the card can be used for self-testing.
 * On a wide window the Review Web layout (desktop.tsx) renders instead.
 */
import type { Exam } from '@review/schema'
import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { Badge, Button, FloatingButton, Html, NavHeader, Screen, Text } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { loadExam, loadManifest } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { lookOf, spacedCode } from '@/screens/home/courses'
import { radius, shadow, space } from '@/theme/tokens'
import { collectLongAnswers, type LongAnswer } from './collect'
import { DesktopLongAnswers } from './desktop'

export function LongAnswers({ code }: { code: string }) {
  const client = useClient()
  const data = useRequest(async () => {
    const m = await loadManifest(client, code)
    const exams = await Promise.all(
      m.exams.map((e) => loadExam(client, code, e.id).catch(() => undefined)),
    )
    return { title: m.title, answers: collectLongAnswers(exams.filter((e): e is Exam => !!e)) }
  }, [client, code])
  const answers = data.data?.answers ?? []
  const predicted = answers.some((a) => a.predicted)
  const look = lookOf({ code, title: data.data?.title ?? code })
  const { wide } = useLayout()

  if (wide)
    return (
      <DesktopLongAnswers
        code={code}
        title={`${spacedCode(code)} · ${look.short}`}
        answers={answers}
        loading={data.loading}
        error={data.error}
        ready={!!data.data}
      />
    )

  return (
    <Screen
      header={<NavHeader title={`${spacedCode(code)} · ${look.short}`} />}
      overlay={
        <>
          <View />
          <FloatingButton
            label="Ask the tutor"
            onPress={() => router.push({ pathname: '/tutor', params: { course: code } })}
          />
        </>
      }
      contentStyle={styles.content}
    >
      <View style={styles.head}>
        <Text variant="labelXs" color="textMuted">
          {predicted ? 'PREDICTED FOR THE FINAL' : 'FROM THE PRACTICE EXAMS'}
        </Text>
        <Text variant="h1">{predicted ? 'Predicted long answers' : 'Long answers'}</Text>
        {data.data && (
          <Text color="textSecondary">
            {answers.length
              ? `${answers.length} question${answers.length === 1 ? '' : 's'} with model answers. Try each one before you open the answer.`
              : 'This course has no long-answer questions with model answers yet.'}
          </Text>
        )}
      </View>
      {data.loading && <ActivityIndicator />}
      {data.error && <Text color="dangerDefault">{data.error.message}</Text>}
      {answers.map((a, i) => (
        <AnswerCard key={`${a.exam.id}/${a.item.id}`} n={i + 1} a={a} code={code} />
      ))}
    </Screen>
  )
}

function AnswerCard({ n, a, code }: { n: number; a: LongAnswer; code: string }) {
  const { colors } = useTheme()
  const [open, setOpen] = useState(false)
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.bgSurface,
          borderColor: colors.borderDefault,
          ...shadow.card(colors),
        },
      ]}
    >
      <View style={styles.cardTop}>
        <Text variant="labelMd" color="textSecondary" style={styles.flex} numberOfLines={1}>
          Q{n} · {a.item.kind}
        </Text>
        {a.predicted ? (
          <Badge label="Predicted" tone="accent" />
        ) : (
          <Badge label={a.exam.title} tone="neutral" />
        )}
      </View>
      <Html html={a.item.prompt} size="md" />
      {open && (
        <View style={[styles.answer, { borderTopColor: colors.borderDefault }]}>
          <Text variant="labelXs" color="textMuted">
            MODEL ANSWER
          </Text>
          <Html html={a.item.solution} size="md" />
        </View>
      )}
      <View style={styles.actions}>
        <Button
          kind={open ? 'secondary' : 'primary'}
          label={open ? 'Hide model answer' : 'Show model answer'}
          onPress={() => setOpen((o) => !o)}
          style={styles.flex}
        />
        <Button
          kind="secondary"
          icon="sparkle"
          label="Ask"
          onPress={() =>
            router.push({ pathname: '/tutor', params: { course: code, item: a.item.id } })
          }
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[20],
    paddingTop: space[8],
    paddingBottom: 120,
    gap: space[16],
  },
  head: { gap: space[8] },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderRadius: radius.xl, padding: space[16], gap: space[12] },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  answer: { borderTopWidth: 1, paddingTop: space[12], gap: space[8] },
  actions: { flexDirection: 'row', gap: space[8] },
})
