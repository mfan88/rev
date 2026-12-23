import { StyleSheet, View } from 'react-native'
import { css, ink } from './ink'
import { MARK } from './timeline'

const COLUMNS = MARK[0]?.length ?? 0

/** The pixels in the order they light up: left to right, broken up by a fixed scatter. */
const PIXELS = MARK.flatMap((row, y) =>
  row.flatMap((on, x) =>
    on ? [{ x, y, at: (x / COLUMNS) * 0.7 + ((x * 7 + y * 11) % 10) / 34 }] : [],
  ),
)

/** A window-wide "rev" whose pixels light up as the console's progress bar fills. Decoration. */
export function BootMark({ share, width }: { share: number; width: number }) {
  const cell = Math.floor((width * 0.56) / COLUMNS)
  return (
    <View
      aria-hidden
      style={[
        styles.root,
        { width: cell * COLUMNS, height: cell * MARK.length, right: width * 0.07 },
      ]}
    >
      {PIXELS.map(({ x, y, at }) => {
        const on = share > at
        return (
          <View
            key={`${x}-${y}`}
            style={[
              styles.pixel,
              { left: x * cell, top: y * cell, width: cell - 2, height: cell - 2 },
              on && styles.on,
            ]}
          />
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: '50%',
    ...css({ transform: 'translateY(-50%)', pointerEvents: 'none' }),
  },
  pixel: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: ink.brandSubtle,
    ...css({ transition: 'background-color 160ms linear, box-shadow 160ms linear' }),
  },
  on: {
    borderColor: ink.brandPrimary,
    backgroundColor: ink.brandPrimary,
    boxShadow: `0px 0px 28px ${ink.brandPrimary}66`,
  },
})
