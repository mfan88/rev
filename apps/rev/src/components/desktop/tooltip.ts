/**
 * A native hover tooltip for a Pressable on web/Tauri: react-native-web does not forward `title`,
 * so this ref callback sets it on the DOM node. No-op on iPhone.
 */
export const tooltip = (label: string) => (node: unknown) => {
  const el = node as { setAttribute?: (k: string, v: string) => void } | null
  el?.setAttribute?.('title', label)
}
