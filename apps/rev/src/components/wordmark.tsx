import { Text } from './text'

/** Brand/Wordmark: lowercase "rev" in Sora Bold. The only brand mark. */
export function Wordmark() {
  return (
    <Text variant="wordmark" accessibilityRole="header" accessibilityLabel="rev">
      rev
    </Text>
  )
}
