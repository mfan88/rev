/**
 * The per-semester bar chart in the Chart card (Figma 14:409): a current-grade bar per course
 * with the target as a ghost bar behind it, or the gap to target, or the score still needed.
 */
import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg'
import { useTheme } from '@/hooks/use-theme'
import { type Colors, fonts, tones } from '@/theme/tokens'
import { axisFor, type Bar, type ChartMode } from './model'

const HEIGHT = 220
const TOP = 8
const BOTTOM = 190
const AXIS = 36
const RIGHT = 4

/** A bar with a 13-radius cap at `capY` and a 4-radius foot at `footY`. */
function barPath(x: number, w: number, capY: number, footY: number) {
  const up = capY <= footY
  const h = Math.abs(footY - capY)
  const rc = Math.min(w / 2, h / 2, 13)
  const rf = Math.min(4, Math.max(h - rc, 0))
  const s = up ? 1 : -1
  return [
    `M${x},${footY - s * rf}`,
    `L${x},${capY + s * rc}`,
    `Q${x},${capY} ${x + rc},${capY}`,
    `L${x + w - rc},${capY}`,
    `Q${x + w},${capY} ${x + w},${capY + s * rc}`,
    `L${x + w},${footY - s * rf}`,
    `Q${x + w},${footY} ${x + w - rf},${footY}`,
    `L${x + rf},${footY}`,
    `Q${x},${footY} ${x},${footY - s * rf}`,
    'Z',
  ].join(' ')
}

const toneColor = (c: Colors, tone: Bar['tone']): string =>
  tone === 'neutral' ? c.textMuted : c[tones[tone].solid]
const toneText = (c: Colors, tone: Bar['tone']): string =>
  tone === 'brand' ? c.brandOnSubtle : tone === 'neutral' ? c.textMuted : c[tones[tone].fg]

export function BarChart({ bars, mode }: { bars: Bar[]; mode: ChartMode }) {
  const { colors } = useTheme()
  const [width, setWidth] = useState(0)
  const { min, max, ticks } = axisFor(bars, mode)
  const y = (v: number) =>
    TOP + ((max - Math.min(Math.max(v, min), max)) / (max - min)) * (BOTTOM - TOP)
  const plot = Math.max(width - AXIS - RIGHT, 0)
  const slot = bars.length ? plot / bars.length : 0
  const barW = Math.min(26, slot * 0.5)
  const ghost = mode === 'grade' ? Math.round(barW * 0.38) : 0
  const tight = slot < 62
  const zero = mode === 'diff' ? y(0) : BOTTOM
  const label = (b: Bar) => (tight ? b.label.replace(/^[A-Z]+\s*/, '') : b.label)
  const summary = bars.map((b) => `${b.label} ${b.text}`).join(', ')
  return (
    <View
      style={{ height: HEIGHT, alignSelf: 'stretch' }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
    >
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {ticks.map((t) => {
            const isTarget =
              mode === 'grade' && bars.length > 0 && bars.every((b) => b.target === t)
            const strong = isTarget || (mode === 'diff' && t === 0)
            return [
              <SvgText
                key={`l${t}`}
                x={0}
                y={y(t) + 4}
                fontFamily={fonts.medium}
                fontSize={11}
                letterSpacing={0.2}
                fill={colors.textMuted}
              >
                {mode === 'diff' ? (t > 0 ? `+${t}` : t < 0 ? `−${-t}` : '0') : `${t}%`}
              </SvgText>,
              <Line
                key={`g${t}`}
                x1={AXIS}
                x2={width - RIGHT}
                y1={y(t)}
                y2={y(t)}
                stroke={strong ? colors.textMuted : colors.borderStrong}
                strokeWidth={1}
                strokeDasharray={strong ? '4 4' : undefined}
              />,
            ]
          })}
          {bars.map((b, i) => {
            const group = barW + ghost
            const x = AXIS + slot * i + (slot - group) / 2
            const cx = x + group / 2
            const top = b.value === null ? null : y(b.value)
            return [
              mode === 'grade' && (
                <Path
                  key={`t${b.id}`}
                  d={barPath(x + ghost, barW, y(b.target), BOTTOM)}
                  fill={colors.borderStrong}
                  opacity={0.6}
                />
              ),
              top !== null && Math.abs(zero - top) > 0.5 && (
                <Path
                  key={`b${b.id}`}
                  d={barPath(x, barW, top, zero)}
                  fill={toneColor(colors, b.tone)}
                />
              ),
              <SvgText
                key={`v${b.id}`}
                x={x + barW / 2}
                y={top === null ? zero - 6 : top <= zero ? top - 6 : top + 14}
                textAnchor="middle"
                fontFamily={fonts.medium}
                fontSize={11}
                letterSpacing={0.2}
                fill={toneText(colors, b.tone)}
              >
                {b.text}
              </SvgText>,
              <SvgText
                key={`x${b.id}`}
                x={cx}
                y={BOTTOM + 20}
                textAnchor="middle"
                fontFamily={fonts.medium}
                fontSize={12}
                fill={colors.textSecondary}
              >
                {label(b)}
              </SvgText>,
            ]
          })}
        </Svg>
      )}
    </View>
  )
}
