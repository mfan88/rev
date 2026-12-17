import { ApiError, type UploadType } from '@review/api'
import { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Icon, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { loadIndex } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { spacedCode } from '@/screens/home/courses'
import { radius, shadow, space } from '@/theme/tokens'
import { CoursePicker } from './course-picker'
import { DropZone } from './drop-zone'
import { addFiles, type Entry, extensionOf, statusLine, summary, TYPES, toSend } from './model'

/** A small ghost × (the kit's IconButton is 36 px and has no disabled state). */
function CloseButton(p: { label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.label}
      disabled={p.disabled}
      hitSlop={6}
      onPress={p.onPress}
      style={({ pressed }) => [
        styles.close,
        pressed && { backgroundColor: colors.bgSubtle },
        p.disabled && styles.disabled,
      ]}
    >
      <Icon name="x" size={16} color="textSecondary" />
    </Pressable>
  )
}

function errorText(e: unknown): string {
  if (e instanceof ApiError) return e.status === 413 ? 'Over 50 MB' : e.message
  return 'Could not reach the server'
}

/**
 * Add course material (Review Web, Figma 20:2407). A modal over the whole window, scrim
 * included, so it sits above the desktop shell. Files are sent one per request.
 */
export function AddMaterialDialog({
  initialCourse,
  initialType,
  onClose,
  onProgress,
}: {
  initialCourse?: string
  /** Preselected type chip, e.g. `outline` from the Grades page's Add course. */
  initialType?: string
  onClose: () => void
  /** Opens the course's pack jobs, offered once files are added. */
  onProgress?: (course: string) => void
}) {
  const { colors } = useTheme()
  const client = useClient()
  const index = useRequest((_signal) => loadIndex(client), [client])
  const courses = index.data?.courses ?? []

  const [picked, setPicked] = useState(initialCourse)
  const course = courses.some((c) => c.code === picked) ? picked : courses[0]?.code
  const [type, setType] = useState<UploadType>(
    TYPES.find((t) => t.id === initialType)?.id ?? 'lecture',
  )
  const [entries, setEntries] = useState<Entry[]>([])
  const [busy, setBusy] = useState(false)

  const pending = useMemo(() => toSend(entries), [entries])
  const added = entries.filter((e) => e.status === 'added').length
  // Done once something went in and nothing is left that could still be sent.
  const done = !busy && added > 0 && pending.length === 0

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const patch = (key: string, next: Partial<Entry>) =>
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...next } : e)))

  async function submit() {
    if (!course || pending.length === 0) return
    setBusy(true)
    for (const entry of pending) {
      patch(entry.key, { status: 'uploading', error: undefined })
      try {
        await client.upload(course, type, [entry.file])
        patch(entry.key, { status: 'added' })
      } catch (e) {
        patch(entry.key, { status: 'error', error: errorText(e) })
      }
    }
    setBusy(false)
  }

  const footer = done
    ? `${added} ${added === 1 ? 'file' : 'files'} added · building the study pack`
    : summary(pending.length, type, course && spacedCode(course))

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onClose()
      }}
    >
      <View style={styles.fill}>
        <Pressable
          accessibilityLabel="Close"
          onPress={() => {
            if (!busy) onClose()
          }}
          style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.shadow}66` }]}
        />
        <View
          accessibilityRole="none"
          aria-modal
          role="dialog"
          aria-label="Add course material"
          style={[
            styles.card,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.borderDefault,
              ...shadow.floating(colors),
            },
          ]}
        >
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
            <View style={styles.header}>
              <View style={styles.grow}>
                <Text variant="h3" style={styles.h}>
                  Add course material
                </Text>
                <Text variant="bodySm" color="textSecondary">
                  Upload files and tag them so they show up in the right course.
                </Text>
              </View>
              <CloseButton label="Close" onPress={onClose} disabled={busy} />
            </View>

            <View style={styles.field}>
              <Text variant="labelSm" color="textSecondary">
                Course
              </Text>
              <CoursePicker
                courses={courses}
                value={course}
                onChange={setPicked}
                disabled={busy}
                loading={index.loading}
              />
              {index.error && (
                <Text variant="bodySm" color="dangerDefault">
                  Could not load your courses.
                </Text>
              )}
            </View>

            <View style={styles.field}>
              <Text variant="labelSm" color="textSecondary">
                Type
              </Text>
              <View style={styles.chips}>
                {TYPES.map((t) => {
                  const on = t.id === type
                  return (
                    <Pressable
                      key={t.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on, disabled: busy }}
                      disabled={busy}
                      onPress={() => setType(t.id)}
                      style={({ pressed }) => [
                        styles.chip,
                        on
                          ? {
                              backgroundColor: colors.brandSubtle,
                              borderColor: colors.brandPrimary,
                            }
                          : {
                              backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
                              borderColor: colors.borderStrong,
                            },
                      ]}
                    >
                      {on && <Icon name="check" size={14} color="brandOnSubtle" />}
                      <Text variant="bodyMd" color={on ? 'brandOnSubtle' : 'textPrimary'}>
                        {t.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            </View>

            <DropZone
              disabled={busy}
              onFiles={(files) => setEntries((list) => addFiles(list, files))}
            />

            {entries.map((e) => (
              <View
                key={e.key}
                style={[
                  styles.file,
                  {
                    borderColor: e.status === 'error' ? colors.dangerDefault : colors.borderDefault,
                  },
                ]}
              >
                <View style={[styles.ext, { backgroundColor: colors.bgSubtle }]}>
                  <Text variant="labelXs" color="textSecondary">
                    {extensionOf(e.name).slice(0, 4).toUpperCase() || 'FILE'}
                  </Text>
                </View>
                <View style={styles.grow}>
                  <Text variant="bodyMdStrong" numberOfLines={1}>
                    {e.name}
                  </Text>
                  <Text
                    variant="bodySm"
                    color={
                      e.status === 'error'
                        ? 'dangerDefault'
                        : e.status === 'added'
                          ? 'successDefault'
                          : 'textMuted'
                    }
                  >
                    {statusLine(e)}
                  </Text>
                </View>
                {e.status === 'added' ? (
                  <Icon name="check-circle" size={18} color="successDefault" />
                ) : (
                  <CloseButton
                    label={`Remove ${e.name}`}
                    disabled={busy}
                    onPress={() => setEntries((list) => list.filter((x) => x.key !== e.key))}
                  />
                )}
              </View>
            ))}
          </ScrollView>

          <View
            style={[
              styles.footer,
              { backgroundColor: colors.bgCanvas, borderTopColor: colors.borderDefault },
            ]}
          >
            <Text variant="bodySm" color="textMuted" style={styles.grow} numberOfLines={1}>
              {footer}
            </Text>
            {done && onProgress && course && (
              <Pressable
                accessibilityRole="button"
                onPress={() => onProgress(course)}
                style={({ pressed }) => [
                  styles.action,
                  pressed && { backgroundColor: colors.bgSubtle },
                ]}
              >
                <Text variant="bodyMdStrong">See progress</Text>
              </Pressable>
            )}
            {!done && (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={onClose}
                style={({ pressed }) => [
                  styles.action,
                  pressed && { backgroundColor: colors.bgSubtle },
                ]}
              >
                <Text variant="bodyMdStrong">Cancel</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !done && (busy || !course || !pending.length) }}
              disabled={!done && (busy || !course || pending.length === 0)}
              onPress={done ? onClose : submit}
              style={({ pressed }) => [
                styles.action,
                {
                  backgroundColor: pressed ? colors.brandPrimaryHover : colors.brandPrimary,
                },
                !done && (busy || !course || pending.length === 0) && styles.disabled,
              ]}
            >
              {!done && <Icon name="arrow-up" size={16} color="textOnBrand" />}
              <Text variant="bodyMdStrong" color="textOnBrand">
                {done ? 'Done' : busy ? 'Adding…' : 'Add material'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space[24] },
  card: {
    width: 560,
    maxWidth: '100%',
    maxHeight: '100%',
    borderWidth: 1,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  scroll: { flexShrink: 1 },
  body: { padding: space[24], gap: space[20] },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space[12], marginBottom: -4 },
  h: { marginBottom: space[4] },
  grow: { flex: 1, minWidth: 0 },
  field: { gap: space[8] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  chip: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space[12],
    borderWidth: 1,
    borderRadius: radius.full,
  },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingVertical: space[12],
    paddingLeft: space[12],
    paddingRight: space[8],
    borderWidth: 1,
    borderRadius: radius.lg,
    marginTop: -space[8],
  },
  ext: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[24],
    paddingVertical: space[16],
    borderTopWidth: 1,
  },
  action: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
    borderRadius: radius.md,
  },
  close: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
})
