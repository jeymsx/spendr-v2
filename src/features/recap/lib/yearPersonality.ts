import { percent } from './recapCopy'

import type { YearRecap } from './yearRecap'

/**
 * The year's money personality: fourteen rules over the whole year, the
 * highest score wins and the next one is named under it.
 *
 * ── Fair to a short year ──
 *
 * A rule that counts something across the year - months, days - counts it
 * against the year that was tracked, so someone who started in May can still
 * be The Consistent for logging nearly every day since. Each rule has a floor
 * on how much year it needs, so two months cannot make a Steady Builder.
 *
 * ── Always one ──
 *
 * The Fresh Start applies to every year at a low score, so the slide always
 * has someone to show.
 */

export interface YearPersonality {
  key: string
  name: string
  /** one sentence, in this person's numbers */
  line: string
  /** a glass picture (components/glass) */
  art: string
}

const FOOD = /food|dining|restaurant|eat|meal|grocer|coffee|caf[eé]|snack|lunch|dinner|breakfast/i
const GIVING = /gift|family|padala|donat|charit|church|tithe|allowance/i
const DEBT = /debt|loan/i

/** "1 month", "8 months". */
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/**
 * fmt: money, in the ledger's currency
 */
export function yearPersonality(
  y: YearRecap,
  fmt: (v: number) => string,
): { top: YearPersonality; runnerUp: YearPersonality | null } {
  const months = y.activeMonths
  const top = y.categories[0] ?? null
  const shareOf = (re: RegExp) => y.categories.filter(c => re.test(c.name)).reduce((s, c) => s + c.share, 0)
  const food = shareOf(FOOD)
  const giving = shareOf(GIVING)
  const debt = shareOf(DEBT)
  const bigShare = y.biggest && y.purchases > 0 ? y.biggest.amount / y.purchases : 0
  const nw = y.netWorth
  const tracked = Math.max(1, y.trackedDays)
  const dec = y.months[11]

  const rules: Array<{ when: boolean; score: number; p: YearPersonality }> = [
    {
      when: !!nw && months >= 4 && nw.monthsUp / months >= 0.8 && nw.change > 0,
      score: 60 + (nw ? nw.monthsUp / months : 0) * 30,
      p: {
        key: 'builder',
        name: 'The Steady Builder',
        art: 'chartUp',
        line: `Your net worth went up in ${nw?.monthsUp} of ${months} months.`,
      },
    },
    {
      when: (y.savingsRate ?? 0) >= 0.3 && y.income > 0,
      score: 45 + Math.min(y.savingsRate ?? 0, 0.6) * 60,
      p: {
        key: 'saver',
        name: 'The Saver',
        art: 'piggy',
        line: `You kept ${fmt(y.net)}, ${percent(y.savingsRate ?? 0)} of what came in.`,
      },
    },
    {
      when: !!y.budgets && y.budgets.tracked >= 4 && y.budgets.onBudget / y.budgets.tracked >= 0.75,
      score: 55 + (y.budgets ? y.budgets.onBudget / y.budgets.tracked : 0) * 30,
      p: {
        key: 'planner',
        name: 'The Planner',
        art: 'target',
        line: `${plural(y.budgets?.onBudget ?? 0, 'month')} inside every limit.`,
      },
    },
    {
      when: !!y.goTo && y.goTo.count >= 50,
      score: 50 + Math.min(y.goTo?.count ?? 0, 150) / 5,
      p: { key: 'regular', name: 'The Regular', art: 'pin', line: `${y.goTo?.count} visits to ${y.goTo?.label}.` },
    },
    {
      when: months >= 3 && food >= 0.35,
      score: 40 + Math.min(food, 0.6) * 60,
      p: { key: 'foodie', name: 'The Foodie', art: 'food', line: `${percent(food)} of the year went on food.` },
    },
    {
      when: months >= 3 && y.purchaseCount >= 30 && y.noSpendDays / tracked >= 0.27,
      score: 42 + Math.min(y.noSpendDays / tracked, 0.5) * 40,
      p: {
        key: 'minimalist',
        name: 'The Minimalist',
        art: 'seedling',
        line: `${plural(y.noSpendDays, 'day')} without spending a thing.`,
      },
    },
    {
      when: bigShare >= 0.1 && y.purchaseCount >= 20,
      score: 40 + Math.min(bigShare, 0.3) * 80,
      p: {
        key: 'bigticket',
        name: 'The Big Ticket',
        art: 'bag',
        line: `One buy was ${percent(bigShare)} of the year.`,
      },
    },
    {
      when: months >= 3 && y.weekendShare >= 0.45,
      score: 38 + Math.min(y.weekendShare, 0.7) * 30,
      p: {
        key: 'weekender',
        name: 'The Weekender',
        art: 'calendar',
        line: `${percent(y.weekendShare)} of your spending was on weekends.`,
      },
    },
    {
      when: y.firstHalfAvg > 0 && y.secondHalfAvg > 0 && y.secondHalfAvg <= y.firstHalfAvg * 0.85,
      score: 52 + Math.min(1 - y.secondHalfAvg / y.firstHalfAvg, 0.5) * 50,
      p: {
        key: 'comeback',
        name: 'The Comeback',
        art: 'rocket',
        line: `July to December cost ${percent(1 - y.secondHalfAvg / y.firstHalfAvg)} less a month.`,
      },
    },
    {
      when: months >= 3 && giving >= 0.1,
      score: 44 + Math.min(giving, 0.3) * 60,
      p: { key: 'giver', name: 'The Giver', art: 'gift', line: `${percent(giving)} went to the people you love.` },
    },
    {
      when: months >= 3 && debt >= 0.08,
      score: 46 + Math.min(debt, 0.3) * 60,
      p: {
        key: 'debtslayer',
        name: 'The Debt Slayer',
        art: 'receipt',
        line: `${percent(debt)} of the year went to paying debts down.`,
      },
    },
    {
      when: dec.active && y.usualMonth > 0 && dec.spent >= y.usualMonth * 1.5,
      score: 40 + Math.min(dec.spent / Math.max(1, y.usualMonth), 3) * 8,
      p: {
        key: 'holiday',
        name: 'The Holiday Spender',
        art: 'party',
        line: `December cost ${(dec.spent / Math.max(1, y.usualMonth)).toFixed(1)} times a usual month.`,
      },
    },
    {
      when: y.trackedDays >= 60 && y.daysLogged / tracked >= 0.9,
      score: 50 + (y.daysLogged / tracked) * 20,
      p: {
        key: 'consistent',
        name: 'The Consistent',
        art: 'flame',
        line: `${plural(y.daysLogged, 'day')} logged out of ${y.trackedDays}.`,
      },
    },
    {
      when: true,
      score: 10,
      p: { key: 'fresh', name: 'The Fresh Start', art: 'star', line: `A big year. ${y.year + 1} is a clean slate.` },
    },
  ]
  // A top category may give a Foodie a more exact line.
  if (top && FOOD.test(top.name)) rules[4].p.line = `${percent(top.share)} of the year went on ${top.name}.`

  const ranked = rules.filter(r => r.when).sort((a, b) => b.score - a.score)
  return { top: ranked[0].p, runnerUp: ranked[1]?.p ?? null }
}

/** Every personality, for the design system and the tests. */
export const YEAR_PERSONALITY_KEYS = [
  'builder',
  'saver',
  'planner',
  'regular',
  'foodie',
  'minimalist',
  'bigticket',
  'weekender',
  'comeback',
  'giver',
  'debtslayer',
  'holiday',
  'consistent',
  'fresh',
]
