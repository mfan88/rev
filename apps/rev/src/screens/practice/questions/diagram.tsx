/**
 * A hand-drawn diagram: take or pick a photo (camera or library only, no file upload), send it
 * to `client.grade`, and show the verdict, the marking steps and a hint.
 */
import { ApiError } from '@review/api'
import type { DiagramItem, GradeResult } from '@review/schema'
import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Image, Platform, StyleSheet, View } from 'react-native'
import { Badge, Button, Html, Icon, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { useClient } from '@/lib/session-context'
import { radius, space, type Tone } from '@/theme/tokens'
import { PhotoGoneError, type Picked, photoBlob, rememberPhoto } from '../upload'

const MAX_UPLOAD = 15 * 1024 * 1024

export function gradeError(e: unknown): string {
  if (e instanceof PhotoGoneError)
    return "This photo isn't available any more. Choose it again, then grade."
  if (e instanceof ApiError) {
    if (e.status === 413) return 'The photo is too large (max 15 MB).'
    if (e.status === 502) return 'The grader did not answer. Try again.'
    if (e.status === 501) return 'Grading is not available on this server yet.'
    return `Grading failed (${e.status}).`
  }
  return "Couldn't reach the server."
}

const VERDICT: Record<GradeResult['verdict'], { label: string; tone: Tone }> = {
  correct: { label: 'Correct', tone: 'success' },
  partial: { label: 'Partly right', tone: 'warning' },
  incorrect: { label: 'Not right yet', tone: 'danger' },
  unreadable: { label: "Couldn't read it", tone: 'neutral' },
}

export function DiagramQuestion({
  course,
  item,
  uri,
  result,
  onChange,
  locked,
  /** Exams grade after submit: the photo is kept and graded later. */
  gradeNow = true,
}: {
  course: string
  item: DiagramItem
  uri?: string
  result?: GradeResult
  onChange: (a: { uri?: string; result?: GradeResult }) => void
  locked?: boolean
  gradeNow?: boolean
}) {
  const client = useClient()
  const [picked, setPicked] = useState<Picked | undefined>(uri ? { uri } : undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const pick = async (camera: boolean) => {
    setError(undefined)
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (!perm.granted) return setError('Allow camera access in Settings to take a photo.')
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 }
    const res = camera
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync(opts)
    const a = res.canceled ? undefined : res.assets[0]
    if (!a) return
    if (a.fileSize && a.fileSize > MAX_UPLOAD) return setError(gradeError(new ApiError(413, '')))
    rememberPhoto(a)
    setPicked(a)
    onChange({ uri: a.uri })
  }

  const grade = async () => {
    if (!picked) return
    setBusy(true)
    setError(undefined)
    try {
      const r = await client.grade(course, item.id, await photoBlob(picked))
      onChange({ uri: picked.uri, result: r })
    } catch (e) {
      setError(gradeError(e))
    } finally {
      setBusy(false)
    }
  }

  const off = locked || busy || !!result
  return (
    <View style={styles.stack}>
      <Text variant="bodySm" color="textSecondary">
        {`Draw the ${item.kind} on paper, then take a photo of it.`}
      </Text>
      {picked && (
        <Image
          source={{ uri: picked.uri }}
          accessibilityLabel="Your diagram"
          style={styles.photo}
          resizeMode="contain"
        />
      )}
      {!result && (
        <View style={styles.row}>
          {Platform.OS !== 'web' && (
            <Button
              label={picked ? 'Retake' : 'Take photo'}
              kind="secondary"
              disabled={off}
              onPress={() => void pick(true)}
              style={styles.flex}
            />
          )}
          <Button
            label={picked ? 'Choose another' : 'Choose photo'}
            kind="secondary"
            disabled={off}
            onPress={() => void pick(false)}
            style={styles.flex}
          />
        </View>
      )}
      {picked && !result && gradeNow && (
        <Button
          label={busy ? 'Grading…' : 'Grade my diagram'}
          icon={busy ? null : 'sparkle'}
          disabled={off}
          onPress={() => void grade()}
        />
      )}
      {error && (
        <Text accessibilityRole="alert" color="dangerDefault">
          {error}
        </Text>
      )}
      {result && <GradeFeedback result={result} />}
      {result && item.solution ? (
        <View style={styles.stack}>
          <Text variant="labelXs" color="textMuted">
            WORKED SOLUTION
          </Text>
          <Html html={item.solution} size="md" />
        </View>
      ) : null}
    </View>
  )
}

export function GradeFeedback({ result }: { result: GradeResult }) {
  const { colors } = useTheme()
  const v = VERDICT[result.verdict]
  return (
    <View
      accessibilityRole="summary"
      style={[
        styles.card,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
      ]}
    >
      <View style={styles.head}>
        <Badge label={v.label} tone={v.tone} />
        <Text variant="labelMd" color="textSecondary">
          {`${Math.round(result.score * 100)}%`}
        </Text>
      </View>
      {result.steps.map((s, i) => (
        <View key={`s-${i}`} style={styles.step}>
          <Icon
            name={s.ok ? 'check' : 'x'}
            size={18}
            color={s.ok ? 'successDefault' : 'dangerDefault'}
          />
          <View style={styles.flex}>
            <Text variant="bodyMdStrong">{s.step}</Text>
            {s.note ? (
              <Text variant="bodySm" color="textSecondary">
                {s.note}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
      {result.mistakes.length > 0 && (
        <Text color="textSecondary">{`Mistakes: ${result.mistakes.join('; ')}`}</Text>
      )}
      {result.hint ? <Text color="textSecondary">{`Hint: ${result.hint}`}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: space[12] },
  row: { flexDirection: 'row', gap: 10 },
  photo: { width: '100%', height: 240, borderRadius: radius.lg },
  card: { gap: space[8], padding: space[12], borderWidth: 1, borderRadius: radius.lg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { flexDirection: 'row', gap: space[8], alignItems: 'flex-start' },
})
