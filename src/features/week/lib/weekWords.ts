import { dayOf, isoDay } from '@/features/payday/lib/days'
import { plainMoney } from '@/features/payday/lib/leftWords'

import type { Apart, WeekLook, WeekRow } from './weekLook'

/**
 * How the weekly summary says things. What happened and by how much, never
 * how well or badly: nothing here praises a cheap week or minds a dear one.
 */

const MONTH_DAY = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })

/** "Dec 14 to 20", "Nov 30 to Dec 6". */
export function weekDates({ from, to }: Pick<WeekLook, 'from' | 'to'>): string {
  const end = from.getMonth() === to.getMonth() ? String(to.getDate()) : MONTH_DAY.format(to)
  return `${MONTH_DAY.format(from)} to ${end}`
}

export const weekTitle = (w: Pick<WeekLook, 'from' | 'to'>) => `Your week, ${weekDates(w)}`

/** Under the figure. */
export function sizeWords({ size, spent, usual }: WeekLook): string {
  if (size === 'usual') return 'An ordinary week for you'
  return `${plainMoney(Math.abs(spent - usual))} ${size} than your usual week`
}

/** On the bell. */
export function weekBody(w: WeekLook): string {
  if (w.size === 'usual') return `An ordinary one. ${plainMoney(w.spent)} spent.`
  return `${plainMoney(w.spent)} spent, ${plainMoney(Math.abs(w.spent - w.usual))} ${w.size} than usual.`
}

const APART: Record<Apart['what'], (a: Apart) => string> = {
  bills: a => `${plainMoney(a.amount)} of bills`,
  plan: a => `${plainMoney(a.amount)} in installments`,
  trip: a => `${plainMoney(a.amount)} on ${a.tag ? `#${a.tag}` : 'a trip'}`,
}

/** "Not counting ₱6,000 of bills and ₱7,500 on #baguio." Null when there is nothing beside it. */
export function apartWords(apart: Apart[]): string | null {
  if (!apart.length) return null
  const words = apart.map(a => APART[a.what](a))
  const list = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]
  return `Not counting ${list}.`
}

/** A line of the summary: a small label, what happened, and a detail. */
export interface WeekLine {
  label: string
  text: string
  sub: string
}

export const rowWords = (r: WeekRow): WeekLine => ({
  label: `${plainMoney(r.by)} ${r.more ? 'more' : 'less'} than usual`,
  text: `${r.name} came to ${plainMoney(r.spent)}`,
  sub: r.reason || (r.usual > 0 ? `Usually about ${plainMoney(r.usual)}` : 'Most weeks have none'),
})

export function triedWords({ category, limit, spent, kept }: NonNullable<WeekLook['tried']>): WeekLine {
  return kept
    ? {
        label: 'You tried',
        text: `${category} stayed within ${plainMoney(limit)}`,
        sub: `It came to ${plainMoney(spent)}`,
      }
    : {
        label: 'You tried',
        text: `${category} came to ${plainMoney(spent)}`,
        sub: `You were trying for ${plainMoney(limit)}`,
      }
}

/** @param soFar  what has gone out on it since, once it was taken up */
export function ideaWords({ category, limit }: NonNullable<WeekLook['idea']>, soFar: number | null): WeekLine {
  return {
    label: soFar === null ? 'Try this week' : 'Trying this week',
    text: `Keep ${category} within ${plainMoney(limit)}`,
    sub: soFar === null ? 'About what a usual week comes to' : `${plainMoney(soFar)} so far`,
  }
}

// ── Where it opens ──────────────────────────────────────────────────────────

/** Home with a week's summary over it: where the bell points (hooks/useWeekLink.ts reads it). */
export const weekUrl = (from: Date) => `/?week=${isoDay(from)}`
export const weekIn = (search: string): Date | null => dayOf(new URLSearchParams(search).get('week'))
