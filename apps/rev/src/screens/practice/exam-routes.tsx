/** Loading wrappers for the exam routes: a published exam by id, or a mock drawn from a bank. */
import { StyleSheet, View } from 'react-native'
import { Button, NavHeader, Screen, Text } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { loadBank, loadExam, loadManifest } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { space } from '@/theme/tokens'
import { DeskButton, DeskHeader, DeskPage } from './desktop'
import { ExamRunner } from './exam-runner'
import { buildMock, flattenSections, parseSeed, topicMap } from './lib/mock'

function Waiting({ error, reload }: { error?: Error; reload: () => void }) {
  const { wide } = useLayout()
  if (wide)
    return (
      <DeskPage>
        <DeskHeader title="Exam" />
        {error ? (
          <>
            <Text color="dangerDefault">{`Couldn't open this exam: ${error.message}`}</Text>
            <View style={styles.deskStart}>
              <DeskButton label="Try again" kind="secondary" onPress={reload} />
            </View>
          </>
        ) : (
          <Text color="textMuted">Loading…</Text>
        )}
      </DeskPage>
    )
  return (
    <Screen header={<NavHeader title="Exam" />}>
      <View style={styles.body}>
        {error ? (
          <>
            <Text color="dangerDefault">{`Couldn't open this exam: ${error.message}`}</Text>
            <Button label="Try again" kind="secondary" onPress={reload} />
          </>
        ) : (
          <Text color="textMuted">Loading…</Text>
        )}
      </View>
    </Screen>
  )
}

export function ExamById({ code, id }: { code: string; id: string }) {
  const client = useClient()
  const exam = useRequest(() => loadExam(client, code, id), [client, code, id])
  if (!exam.data) return <Waiting error={exam.error} reload={exam.reload} />
  return <ExamRunner key={exam.data.id} code={code} exam={exam.data} />
}

export function MockExam({
  code,
  bank,
  seed,
  mix,
}: {
  code: string
  bank: string
  seed: string
  mix?: string
}) {
  const client = useClient()
  const exam = useRequest(async () => {
    const s = parseSeed(seed)
    if (!s) throw new Error('that mock code is not valid')
    const [manifest, b] = await Promise.all([
      loadManifest(client, code),
      loadBank(client, code, bank),
    ])
    const known = mix && b.mixes?.some((m) => m.id === mix) ? mix : undefined
    return buildMock(
      b,
      s,
      flattenSections(manifest.sections),
      known,
      known ? topicMap(manifest.sections) : undefined,
    )
  }, [client, code, bank, seed, mix])
  if (!exam.data) return <Waiting error={exam.error} reload={exam.reload} />
  return <ExamRunner key={exam.data.id} code={code} exam={exam.data} />
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[12], gap: space[12] },
  deskStart: { flexDirection: 'row' },
})
