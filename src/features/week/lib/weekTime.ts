import { addDays, isoDay, startOfDay } from '@/features/payday/lib/days'

import type { PayPeriod } from '@/features/payday/lib/payPeriod'

/**
 * Which morning a week's summary is said on.
 *
 * Monday's, unless pay comes in that day. Then the payday plan is the thing
 * to look at, and two messages in one day is one too many, so the summary
 * waits for the next day without pay. Not for ever: by Thursday the week is
 * half over, and it is said anyway.
 *
 * Pay counts once it has landed, and also while it is expected: "Your pay is
 * in" at noon after "Your week" at nine would still be two.
 */
const LONGEST_WAIT = 3

export function saidOn(monday: Date, { period, paidOn }: { period?: PayPeriod | null; paidOn?: string | null }): Date {
  const isPayday = (day: Date) => {
    const is = (d: Date | null | undefined) => !!d && startOfDay(d).getTime() === day.getTime()
    return (
      paidOn === isoDay(day) || is(period?.landed?.date) || (!!period && period.kind !== 'window' && is(period.until))
    )
  }
  for (let i = 0; i < LONGEST_WAIT; i++) {
    const day = addDays(monday, i)
    if (!isPayday(day)) return day
  }
  return addDays(monday, LONGEST_WAIT)
}
