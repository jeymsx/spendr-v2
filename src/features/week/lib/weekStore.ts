import db from '@/db/db'
import { isoDay } from '@/features/payday/lib/days'

import { readTries, WEEK_TRIES_KEY, withTry } from './weekTry'

import type { WeekTry } from './weekTry'
import type { MetaRow } from '@/types'

/** 'off' when it was turned off on this device; anything else is on. */
export const WEEK_SUMMARY_KEY = 'weekSummary'
/** The last day "Your pay is in" was said, 'YYYY-MM-DD'. */
const PAY_SAID_KEY = 'paySaidOn'

export const setWeekSummary = (on: boolean) => db.meta.put({ key: WEEK_SUMMARY_KEY, value: on ? 'on' : 'off' })

/** That day, asked of the database itself: a pass right after pay was said must not miss it. */
export async function paySaidOn(): Promise<string | null> {
  const row = (await db.meta.get(PAY_SAID_KEY)) as MetaRow<string> | undefined
  return row?.value ?? null
}

/** Answer "Try this week": the one answer that week keeps. */
export async function answerTry(next: WeekTry) {
  await db.transaction('rw', db.meta, async () => {
    const row = (await db.meta.get(WEEK_TRIES_KEY)) as MetaRow<unknown> | undefined
    await db.meta.put({ key: WEEK_TRIES_KEY, value: withTry(readTries(row?.value), next) })
  })
}

/**
 * Pay was just announced, so the week waits for tomorrow (weekTime.ts): the
 * day is remembered, and a summary already on the bell this morning that
 * nobody has looked at is taken back, to come again then.
 */
export async function makeWayForPay(now: Date) {
  const day = isoDay(now)
  await db.transaction('rw', [db.notifications, db.meta], async () => {
    await db.meta.put({ key: PAY_SAID_KEY, value: day })
    await db.notifications.filter(n => n.kind === 'week' && !n.read && isoDay(new Date(n.at)) === day).delete()
  })
}
