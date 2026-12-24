/**
 * What was said to "Try this week", so the next summary can say how it went.
 * On this device only, like the plan it is closest to (payday/lib/paydayPlan.ts).
 */
export const WEEK_TRIES_KEY = 'weekTries'

/** As long as a "Not this week" is minded, and then some. */
export const KEEP_TRIES = 12

export interface WeekTry {
  /** The Monday of the week it is for, 'YYYY-MM-DD'. */
  week: string
  category: string
  limit: number
  currency: string
  answer: 'yes' | 'no'
}

/** What was stored, or nothing at all when it is not a list of these. */
export function readTries(value: unknown): WeekTry[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (t): t is WeekTry =>
      !!t &&
      typeof t.week === 'string' &&
      typeof t.category === 'string' &&
      Number.isFinite(t.limit) &&
      (t.answer === 'yes' || t.answer === 'no'),
  )
}

/** The list with this answer in it: one a week, the last one given. */
export const withTry = (tries: WeekTry[], next: WeekTry): WeekTry[] =>
  [...tries.filter(t => t.week !== next.week), next].slice(-KEEP_TRIES)
