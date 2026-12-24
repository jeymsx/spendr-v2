import { netWorthNow } from '@/features/insights/lib/netWorth'
import { yearLine } from '@/features/recap/lib/yearLine'
import { yearPersonality } from '@/features/recap/lib/yearPersonality'
import { gamePlan } from '@/features/recap/lib/yearPlan'
import { buildYearRecap } from '@/features/recap/lib/yearRecap'
import { fmt } from '@/shared/lib/money/money'

import type { RecapInputs } from '@/features/recap/lib/recapData'
import type { YearLine } from '@/features/recap/lib/yearLine'
import type { YearPersonality } from '@/features/recap/lib/yearPersonality'
import type { PlanMove } from '@/features/recap/lib/yearPlan'
import type { YearRecap } from '@/features/recap/lib/yearRecap'

/**
 * Everything the yearly Wrapped shows, worked out once from what the monthly
 * one already reads (../recapData.ts readRecapInputs).
 */
export interface YearWrapped {
  recap: YearRecap
  personality: { top: YearPersonality; runnerUp: YearPersonality | null }
  /** One sentence no other slide says, or null when nothing stands out (../yearLine.ts). */
  line: YearLine | null
  plan: PlanMove[]
}

export function yearFrom(
  inputs: RecapInputs,
  { year, currency, now = new Date() }: { year: number; currency: string; now?: Date },
): YearWrapped | null {
  const debts = inputs.includeDebts ? (inputs.debts ?? []) : []
  const recap = buildYearRecap({
    year,
    transactions: inputs.transactions,
    categories: inputs.categories,
    badges: inputs.badges,
    netWorthNow: netWorthNow(inputs.accounts, inputs.transactions, currency, inputs.rates, {
      debts,
      includeDebts: !!inputs.includeDebts,
    }),
    currency,
    globalRollover: inputs.rollover,
    now,
    debts,
    includeDebts: !!inputs.includeDebts,
  })
  if (!recap) return null
  // Whole pesos: a year's figures read as "₱35,004", never "₱35,004.00".
  const money = (v: number) => fmt(Math.round(v), currency).replace(/[.,]00$/, '')
  const budgets: Record<string, number> = {}
  for (const c of inputs.categories ?? []) if ((c.budget ?? 0) > 0) budgets[c.name] = c.budget!
  const personality = yearPersonality(recap, money)
  return {
    recap,
    personality,
    line: yearLine({ recap, transactions: inputs.transactions, personality: personality.top.key, fmt: money, now }),
    plan: gamePlan(recap, money, { budgets }),
  }
}

/**
 * The slides, in order, for this year: a slide with nothing to say is left
 * out rather than shown empty.
 *
 * In chapters, each opened by a line on its own slide: the money, the habits
 * behind it, then who you were. One line about the year follows, when there
 * is one, then the plan, a closing line, and last the cards to share, which
 * wait for you. A chapter with nothing in it is left out with its opening line.
 */
export function yearSlides(w: YearWrapped): string[] {
  const r = w.recap
  const ids = ['intro', 'money', 'spent', 'months']
  if (r.categories.length) ids.push('categories')
  if (r.biggest || r.goTo) ids.push('biggest')
  const habits = []
  if (r.daysLogged > 0) habits.push('days')
  if (r.budgets) habits.push('budgets')
  if (r.netWorth && r.netWorth.change !== 0) habits.push('networth')
  if (r.badges.length) habits.push('badges')
  if (habits.length) ids.push('habits', ...habits)
  ids.push('you', 'personality')
  if (w.line) ids.push('line')
  if (w.plan.length) ids.push('plan')
  ids.push('outro', 'cards')
  return ids
}
