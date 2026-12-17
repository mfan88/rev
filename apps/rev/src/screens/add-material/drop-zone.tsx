import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { Icon, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { ACCEPT, HINT } from './model'

/** Opens the system file picker (web and the Mac app's webview). */
export function browseFiles(onFiles: (files: File[]) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.multiple = true
  input.accept = ACCEPT
  input.onchange = () => onFiles(Array.from(input.files ?? []))
  input.click()
}

/**
 * The dashed drop target. Uses the browser's drag-and-drop events, so it works on web only;
 * the route never renders on iPhone.
 */
export function DropZone({
  onFiles,
  disabled,
}: {
  onFiles: (files: File[]) => void
  disabled?: boolean
}) {
  const { colors } = useTheme()
  const ref = useRef<ComponentRef<typeof View>>(null)
  const [over, setOver] = useState(false)
  const latest = useRef({ onFiles, disabled })
  latest.current = { onFiles, disabled }

  useEffect(() => {
    if (Platform.OS !== 'web') return
    const el = ref.current as unknown as HTMLElement | null
    if (!el) return
    let depth = 0
    const enter = (e: DragEvent) => {
      e.preventDefault()
      depth++
      if (!latest.current.disabled) setOver(true)
    }
    const overZone = (e: DragEvent) => {
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = latest.current.disabled ? 'none' : 'copy'
    }
    const leave = () => {
      depth = Math.max(0, depth - 1)
      if (depth === 0) setOver(false)
    }
    const drop = (e: DragEvent) => {
      e.preventDefault()
      depth = 0
      setOver(false)
      if (!latest.current.disabled) latest.current.onFiles(Array.from(e.dataTransfer?.files ?? []))
    }
    // A file dropped anywhere else would make the webview open it in place of the app.
    const block = (e: DragEvent) => e.preventDefault()
    el.addEventListener('dragenter', enter)
    el.addEventListener('dragover', overZone)
    el.addEventListener('dragleave', leave)
    el.addEventListener('drop', drop)
    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      el.removeEventListener('dragenter', enter)
      el.removeEventListener('dragover', overZone)
      el.removeEventListener('dragleave', leave)
      el.removeEventListener('drop', drop)
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [])

  return (
    <View
      ref={ref}
      style={[
        styles.zone,
        {
          backgroundColor: over ? colors.brandSubtle : colors.bgCanvas,
          borderColor: over ? colors.brandPrimary : colors.borderStrong,
        },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: colors.brandSubtle }]}>
        <Icon name="upload-simple" size={22} color="brandPrimary" />
      </View>
      <Text variant="bodyMdStrong" style={styles.title}>
        Drop files here or browse
      </Text>
      <Text variant="bodySm" color="textMuted">
        {HINT}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => browseFiles(onFiles)}
        style={({ pressed }) => [
          styles.browse,
          {
            backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
            borderColor: colors.borderStrong,
          },
          disabled && styles.disabled,
        ]}
      >
        <Text variant="labelMd">Browse files</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  zone: {
    alignItems: 'center',
    gap: space[8],
    paddingVertical: 32,
    paddingHorizontal: space[24],
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
  },
  tile: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space[4],
  },
  title: { marginBottom: space[4] },
  browse: {
    marginTop: space[8],
    height: 32,
    paddingHorizontal: space[12],
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
  },
  disabled: { opacity: 0.5 },
})
