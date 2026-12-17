import { breakpoints } from '@/theme/tokens'

/** Which desktop layout applies: only on web, by window width. Pure, so it can be tested. */
export function layoutFor(os: string, width: number) {
  const web = os === 'web'
  return { width, wide: web && width >= breakpoints.wide, full: web && width >= breakpoints.full }
}

/** The desktop assistant panel's width: the default, and the range a drag may set. */
export const assistantWidth = { initial: 340, min: 300, max: 640 } as const
/** Narrowest the main column may get when the panel is dragged wider. */
const MAIN_MIN = 480

/**
 * The panel width to draw: `want` kept between `assistantWidth.min` and `.max`, and narrow enough
 * that the main column keeps `MAIN_MIN` beside a `sidebar` of that width (0 when collapsed).
 */
export function clampAssistantWidth(want: number, windowWidth: number, sidebar: number): number {
  const room = windowWidth - sidebar - MAIN_MIN
  const upper = Math.max(assistantWidth.min, Math.min(assistantWidth.max, room))
  return Math.round(Math.min(upper, Math.max(assistantWidth.min, want)))
}
