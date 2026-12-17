import { breakpoints } from '@/theme/tokens'

/** Which desktop layout applies: only on web, by window width. Pure, so it can be tested. */
export function layoutFor(os: string, width: number) {
  const web = os === 'web'
  return { width, wide: web && width >= breakpoints.wide, full: web && width >= breakpoints.full }
}
