import { plainMoney } from '@/features/payday/lib/leftWords'
import { daysCounted, isOn, tagTotals, tripBudget, tripFor, tripMoney } from '@/features/tags/lib/tags'
import { spendingRows } from '@/features/transactions/lib/installments'
import { formatWhole } from '@/shared/lib/money/currency'
import { getBaseCurrency } from '@/shared/lib/money/money'
import { toDateInput } from '@/shared/lib/txDate'

import type { Reminder } from './reminders'
import type { TripMoney } from '@/features/tags/lib/tags'
import type { Transaction, TripRow } from '@/types'

/**
 * What is left of a trip, at 9 on each of its nights.
 *
 * A trip's budget goes on the days nobody opens an app to look at it, so it
 * comes to them: once a day, while the trip is on, for one that has both dates
 * and a budget. The figure is from what has been logged when the list is
 * built, and logging anything builds it again (ReminderSync), so tonight's is
 * right as of the last thing entered.
 *
 * It takes the place of that day's check-in (nudge.ts): both ask to have the
 * day logged, and one message a night is enough.
 */

/** 9 PM, local time: after dinner, when the day's spending is mostly done. */
export const TRIP_HOUR = 21

/** After the night of `day`, how it stands. Says what is so, and leaves what to do about it alone. */
function words(tag: string, trip: TripRow, money: TripMoney, net: number, day: string) {
  const of = `${plainMoney(net)} of ${plainMoney(money.budget)} so far.`
  if (money.over) return { title: `#${tag} is ${plainMoney(-money.left)} over`, body: of }
  const title = `${plainMoney(money.left)} left for #${tag}`
  const days = daysCounted(day, trip.end!) - 1
  if (days < 1) return { title, body: `It was the last day. ${of}` }
  if (money.left <= 0) return { title, body: of }
  return days === 1
    ? { title, body: 'One more day to go.' }
    : { title, body: `About ${formatWhole(Math.floor(money.left / days), getBaseCurrency())} a day for ${days} more days.` }
}

/** @returns  one for each night still ahead, by its day, until `until` */
export function tripReminders({
  trips = [],
  transactions = [],
  now,
  until,
}: {
  trips?: TripRow[]
  transactions?: Transaction[]
  now: Date
  /** Milliseconds: nothing is scheduled past it. */
  until: number
}): Reminder[] {
  const live = trips.filter(t => t.start && t.end && t.end >= toDateInput(now) && tripFor(trips, t.tag) === t)
  if (!live.length) return []
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString()
  // Up to today, as a tag's page counts it (features/tags/hooks/useTagPage.ts).
  const totals = tagTotals(spendingRows(transactions.filter(t => (t.date ?? '') < end)))

  const out: Reminder[] = []
  for (const trip of live) {
    const budget = tripBudget(trip)
    const net = totals.find(t => t.tag === trip.tag)?.net ?? 0
    for (let i = 0; ; i++) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, TRIP_HOUR)
      const day = toDateInput(at)
      if (day > trip.end! || at.getTime() > until) break
      if (!isOn(trip, day) || at.getTime() <= now.getTime()) continue
      const money = tripMoney(trip, budget, net, day)
      if (!money) break
      out.push({
        tag: `trip:${trip.tag}:${day}`,
        fireAt: at.toISOString(),
        ...words(trip.tag, trip, money, net, day),
        url: `/tags/${encodeURIComponent(trip.tag)}`,
      })
    }
  }
  return out
}
