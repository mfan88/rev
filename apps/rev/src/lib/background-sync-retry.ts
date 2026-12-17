const FIRST_RETRY = 30_000
const MAX_RETRY = 5 * 60_000

/** Next wait after a failed background sync: 30 s, 60 s, 120 s… up to 5 min. */
export const nextRetry = (last: number | null) =>
  last === null ? FIRST_RETRY : Math.min(last * 2, MAX_RETRY)
