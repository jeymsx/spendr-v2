import { dayName } from '@/shared/lib/dayWords'

import { pace } from './goals'

import type { AllocatedGoal } from '@/types'

export interface GoalLine {
  text: string
  tone: 'good' | 'warn' | 'late' | 'quiet'
}

/** Whether what is left is one sum by a day, rather than so much a month. */
export const inLastMonth = (p: { months: number }) => p.months < 1

/**
 * The one line a goal carries on a list: what it needs of you.
 *
 * That is so much a month when it has a date, and the monthly amount was only
 * on the goal's own page - so choosing between two goals meant opening both.
 * With under a month left there is no "a month" to it: it is the whole of
 * what is left, by a day.
 *
 * @param money  how the list writes an amount: short on a phone's tile, in full on a computer's card
 */
export function goalLine(goal: AllocatedGoal, today: Date, money: (n: number) => string): GoalLine {
  if (goal.archived) return { text: 'Archived', tone: 'quiet' }
  // It can never move, which outranks anything about how fast it should.
  if (goal.linkedCount === 0) return { text: 'No account attached', tone: 'warn' }
  if (goal.complete) return { text: 'Reached', tone: 'good' }
  const p = pace(goal, today)
  if (!p || !goal.targetDate) return { text: 'No date set', tone: 'quiet' }
  if (p.done) return { text: 'Reached', tone: 'good' }
  if (p.overdue) return { text: 'Past its date', tone: 'late' }
  if (inLastMonth(p))
    return { text: `${money(p.perMonth)} by ${dayName(new Date(`${goal.targetDate}T00:00:00`), today)}`, tone: 'quiet' }
  return { text: `${money(p.perMonth)} a month`, tone: 'quiet' }
}
