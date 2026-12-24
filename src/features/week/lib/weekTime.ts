import { addDays, isoDay, startOfDay } from '@/features/payday/lib/days'

import type { PayPeriod } from '@/features/payday/lib/payPeriod'

/**
 * Which morning a week's summary is said on: this one, or tomorrow's.
 *
 * Monday's, unless "Your pay is in" was said that day. Then the payday plan
 * is the thing to look at, and two messages in one day is one too many, so
 * the summary waits for the next. The same goes for any later day, for
 * somebody who only opens Spendr on a Thursday that happens to be payday.
 *
 * Pay expected on the Monday holds it back too: "Your pay is in" at noon after
 * "Your week" at nine would still be two. Only for that one day, because pay
 * that is late can be late all week.
 *
 * It is dated the morning it is said, not the Monday it is about: the bell
 * takes anything older than its last look as read (db/notifications.ts).
 */
export function saidOn(now: Date, { period, paidOn }: { period?: PayPeriod | null; paidOn?: string | null }): Date {
  const today = startOfDay(now)
  const expected =
    today.getDay() === 1 &&
    !!period &&
    period.kind !== 'window' &&
    startOfDay(period.until).getTime() === today.getTime()
  return paidOn === isoDay(today) || expected ? addDays(today, 1) : today
}
