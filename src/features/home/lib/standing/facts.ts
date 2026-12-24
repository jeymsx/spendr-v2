import { daysBetween, isoOf, num, startOfDay, weekdayName } from './format'

/**
 * Everything the note is allowed to know, read once and handed to the
 * composer as plain data - so a note can be written for any situation by
 * writing the situation down, without a database (scenarios.ts does exactly
 * that, for the tests and the gallery).
 *
 * Every part may be missing and none may be trusted to be tidy: the composer
 * says what it can from what is there, and nothing more.
 */

export interface BillFact {
  name: string
  amount: number
  date: Date
  kind: 'bill' | 'card' | 'loan' | 'debt'
  account: string | null
  overdue: boolean
}

/** How today's weekday usually goes. */
export interface WeekdayFact {
  name: string
  rank: 'quiet' | 'busy' | null
}

export interface MonthFact {
  /** Today's date in the month, 1-31. */
  day: number
  /** Days in the month. */
  days: number
  /** Spent so far this month. */
  spent: number
  /** Came in so far this month. */
  earned: number
  spentToday: number
  spentYesterday: number | null
  /** Spent over the same days last month, or null when there was no last month. */
  prevSpent: number | null
  /** Days in a row, counting back from today, with nothing spent. */
  quietRun: number
  biggestDay: { label: string; amount: number } | null
  /** Biggest first. */
  byCategory: Array<{ name: string; value: number }>
  /** The biggest single purchase outside the bills. */
  biggestBuy: { name: string; amount: number; category: string | null } | null
  /** What each of the last seven days cost, oldest first, today last. */
  last7: number[]
  /** How today's weekday usually goes. */
  weekday: WeekdayFact | null
}

export interface BudgetFact {
  total: number
  /** `forBill`: the limit is there for a bill, so filling it is not news. */
  rows: Array<{ name: string; budget: number; spent: number; fixed: boolean; forBill?: boolean }>
}

export interface PlanFact {
  /** Left to spend until payday, the figure Home leads with. Below zero when more is due than there is. */
  left: number | null
  /** What that is a day. */
  leftPerDay?: number | null
  payDate: Date | null
  payName: string | null
  payAmount: number | null
  /** What is due, soonest first. */
  bills: BillFact[]
  /** The first day the money would run out. */
  shortOn: Date | null
  /** The first day it would dip under the floor. */
  belowFloorOn: Date | null
  floor: number
  /** What can be spent today. */
  liquid: number | null
}

export interface WorthFact {
  total: number
  spending: number
  savings: number
  invested: number
  /** Cards, loans, and what is owed to people. */
  owed: number
  owedToYou: number
  /** How it has moved since the 1st. */
  changeMonth: number | null
}

export interface CardFact {
  name: string
  owed: number
  limit: number | null
  free: number | null
}

export interface GoalFact {
  name: string
  saved: number
  target: number
  pct: number
  left: number
}

/* A type rather than an interface, so a set of facts is also a plain record:
   scenarios.ts merges one over another key by key. */
export type StandingFacts = {
  now: Date
  name: string
  currency: string
  /** Everything ever logged. */
  txCount: number
  /** Rows written for today. */
  loggedToday: number
  month: MonthFact
  budget: BudgetFact | null
  plan: PlanFact | null
  worth: WorthFact | null
  cards: CardFact[]
  goal: GoalFact | null
  /** The month before. */
  last: { spent: number | null; earned: number | null; label: string | null }
}

/** A day that had spending, and how much. */
export interface DaySpend {
  iso: string
  amount: number
}

/**
 * Days in a row with nothing spent, counting back from today. Today counts
 * when nothing has been spent in it yet - the note is read during the day, and
 * "no spending today" is the start of a streak, not the end of one.
 *
 * @param spendByDay  every day that had any, in any order
 * @param since  the first day there is a ledger for, so a streak cannot reach back before it
 */
export function quietRunOf(spendByDay: DaySpend[], now: Date, since: string | null = null): number {
  const spent = new Set(spendByDay.filter(d => d.amount > 0).map(d => d.iso))
  let run = 0
  for (let i = 0; i < 400; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    const iso = isoOf(d)
    if (since && iso < since) break
    if (spent.has(iso)) break
    run++
  }
  return run
}

/**
 * How today's weekday usually goes: "quiet" when it costs well under a normal
 * day, "busy" when it costs well over, and nothing when there is no clear
 * pattern. Needs six weeks of history to say anything - a pattern in three
 * Wednesdays is a coincidence.
 *
 * @param spendByDay  the last twelve weeks, a row per day that had spending
 * @param since  the first day there is a ledger for
 */
export function weekdayPatternOf(spendByDay: DaySpend[], now: Date, since: string | null): WeekdayFact | null {
  if (!since) return null
  const weeks = Math.floor(daysBetween(new Date(`${since}T12:00:00`), now) / 7)
  if (weeks < 6) return null
  const span = Math.min(weeks, 12)
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - span * 7)
  const startIso = isoOf(start)
  const todayIso = isoOf(now)
  const sums = [0, 0, 0, 0, 0, 0, 0]
  for (const d of spendByDay) {
    if (d.iso < startIso || d.iso >= todayIso) continue
    const dow = new Date(`${d.iso}T12:00:00`).getDay()
    sums[dow] += num(d.amount)
  }
  const perDay = sums.map(v => v / span)
  const mean = perDay.reduce((a, b) => a + b, 0) / 7
  if (mean <= 0) return null
  const today = perDay[now.getDay()]
  const rank = today <= mean * 0.55 ? 'quiet' : today >= mean * 1.7 ? 'busy' : null
  return { name: `${weekdayName(startOfDay(now))}s`, rank }
}
