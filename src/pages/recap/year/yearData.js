import { buildYearRecap } from '../../../lib/yearRecap'
import { yearPersonality } from '../../../lib/yearPersonality'
import { gamePlan } from '../../../lib/yearPlan'
import { netWorthNow } from '../../../lib/netWorth'
import { fmt } from '../../../lib/money'

/**
 * Everything the yearly Wrapped shows, worked out once from what the monthly
 * one already reads (../recapData.js readRecapInputs).
 *
 * @typedef {object} YearWrapped
 * @property {import('../../../lib/yearRecap').YearRecap} recap
 * @property {{top: import('../../../lib/yearPersonality').YearPersonality, runnerUp: import('../../../lib/yearPersonality').YearPersonality|null}} personality
 * @property {import('../../../lib/yearPlan').PlanMove[]} plan
 */

/**
 * @param {Awaited<ReturnType<typeof import('../recapData').readRecapInputs>>} inputs
 * @param {{year: number, currency: string, now?: Date}} opts
 * @returns {YearWrapped|null}
 */
export function yearFrom(inputs, { year, currency, now = new Date() }) {
  const debts = inputs.includeDebts ? (inputs.debts ?? []) : []
  const recap = buildYearRecap({
    year,
    transactions: inputs.transactions,
    categories: inputs.categories,
    badges: inputs.badges,
    netWorthNow: netWorthNow(inputs.accounts, inputs.transactions, currency, inputs.rates,
      { debts, includeDebts: !!inputs.includeDebts }),
    currency,
    globalRollover: inputs.rollover,
    now,
    debts,
    includeDebts: !!inputs.includeDebts,
  })
  if (!recap) return null
  // Whole pesos: a year's figures read as "₱35,004", never "₱35,004.00".
  const money = (/** @type {number} */ v) => fmt(Math.round(v), currency).replace(/[.,]00$/, '')
  /** @type {Record<string, number>} */
  const budgets = {}
  for (const c of inputs.categories ?? []) if ((c.budget ?? 0) > 0) budgets[c.name] = c.budget
  return {
    recap,
    personality: yearPersonality(recap, money),
    plan: gamePlan(recap, money, { budgets }),
  }
}

/**
 * The slides, in order, for this year: a slide with nothing to say is left
 * out rather than shown empty.
 *
 * @param {YearWrapped} w
 * @returns {string[]}
 */
export function yearSlides(w) {
  const r = w.recap
  const ids = ['intro', 'spent', 'months']
  if (r.categories.length) ids.push('categories')
  if (r.biggest || r.goTo) ids.push('biggest')
  if (r.daysLogged > 0) ids.push('days')
  if (r.budgets) ids.push('budgets')
  if (r.netWorth && r.netWorth.change !== 0) ids.push('networth')
  if (r.badges.length) ids.push('badges')
  ids.push('personality')
  if (w.plan.length) ids.push('plan')
  ids.push('summary')
  return ids
}
