import { describe, it, expect } from 'vitest'

import { YEAR_PERSONALITY_KEYS, yearPersonality } from './yearPersonality'
import { gamePlan, planCandidates, planProgress } from './yearPlan'
import { buildYearRecap, median, repeatCharges, wrappedYear, yearWrappedOnHome } from './yearRecap'

import type { YearRecap } from './yearRecap'
import type { Category, Transaction } from '@/types'

/**
 * The yearly Wrapped's figures, personality and plan.
 *
 * Dates are LOCAL, built with new Date(y, m, d, h) and stored as ISO strings,
 * like recap.test.ts. "Now" is 2 January 2027, so 2026 is the finished year.
 */

const NOW = new Date(2027, 0, 2, 10)
/** m: 1-12 */
const at = (m: number, d: number, h = 12) => new Date(2026, m - 1, d, h).toISOString()
let n = 0
const tx = (r: Omit<Transaction, 'txId'>): Transaction => ({ txId: `t${n++}`, ...r })
const spend = (m: number, d: number, amount: number, category = 'Food', more: Partial<Transaction> = {}) =>
  tx({ type: 'expense', amount, category, account: 'BPI', date: at(m, d), ...more })
const earn = (m: number, d: number, amount: number) =>
  tx({ type: 'inflow', amount, category: 'Salary', account: 'BPI', date: at(m, d) })
const valueOf = (t: Transaction) => t.amount ?? 0
const fmt = (v: number) => `₱${Math.round(v).toLocaleString('en-US')}`
const year = (transactions: Transaction[], more: Partial<Parameters<typeof buildYearRecap>[0]> = {}) =>
  buildYearRecap({ year: 2026, transactions, now: NOW, priceOf: valueOf, ...more })

/** A year that is the same every month, with December heavy and food growing after June. */
function steadyYear() {
  const rows = []
  for (let m = 1; m <= 12; m++) {
    rows.push(earn(m, 15, 50000))
    rows.push(spend(m, 1, 12000, 'Rent', { description: 'Rent' }))
    const food = m <= 6 ? 8000 : 10000
    rows.push(spend(m, 5, food / 2, 'Food', { description: 'Jollibee' }))
    rows.push(spend(m, 20, food / 2, 'Food', { description: 'Jollibee' }))
    rows.push(spend(m, 9, 549, 'Bills', { description: 'Netflix' }))
    rows.push(spend(m, 9, 279, 'Bills', { description: 'Spotify' }))
    rows.push(spend(m, 10, 149, 'Bills', { description: 'iCloud' }))
    if (m === 12) rows.push(spend(12, 23, 20000, 'Shopping', { description: 'Christmas gifts' }))
  }
  return rows
}

describe('the year, added up from its months', () => {
  const y = year(steadyYear()) as YearRecap

  it('counts every finished month and adds them up', () => {
    expect(y.activeMonths).toBe(12)
    expect(y.partial).toBe(false)
    expect(y.income).toBe(600000)
    const monthly = 12000 + 549 + 279 + 149
    expect(y.spent).toBe(monthly * 12 + 6 * 8000 + 6 * 10000 + 20000)
    expect(y.net).toBe(y.income - y.spent)
  })

  it('finds the heavy month and the usual one', () => {
    expect(y.peak?.label).toBe('December')
    expect(y.usualMonth).toBeLessThan(y.peak?.spent ?? 0)
  })

  it('names the category that grew after June', () => {
    expect(y.grew).toEqual({ name: 'Food', pct: 25 })
  })

  it('finds the go-to place across the year, not per month', () => {
    expect(y.goTo?.label).toBe('Jollibee')
    expect(y.goTo?.count).toBe(24)
  })

  it('never calls rent the biggest buy', () => {
    const y2 = year([
      spend(3, 1, 50000, 'Rent', { description: 'Rent' }),
      spend(3, 4, 900, 'Food', { description: 'Pizza' }),
    ])
    expect(y2?.biggest?.description).toBe('Pizza')
  })

  it('takes the biggest buy from all twelve months', () => {
    expect(y.biggest?.amount).toBe(20000)
    expect(y.biggest?.month).toBe('2026-12')
  })

  it('finds what repeats every month at the same price', () => {
    expect(y.repeats.map(r => r.label)).toEqual(['Netflix', 'Spotify', 'iCloud'])
    expect(y.repeats[0].yearly).toBe(549 * 12)
  })

  it('counts days logged and the longest quiet run', () => {
    expect(y.daysLogged).toBe(12 * 6 + 1)
    expect(y.trackedDays).toBe(365)
    expect(y.longestNoSpend?.days).toBeGreaterThan(5)
  })
})

describe('what the year leaves out', () => {
  it('is nothing at all for a year with nothing in it', () => {
    expect(year([])).toBeNull()
  })

  it('leaves out what is dated after now', () => {
    const y = year([spend(12, 3, 100), spend(12, 30, 999)], { now: new Date(2026, 11, 29, 20) })
    expect(y?.spent).toBe(100)
  })

  it('knows a year that started after January', () => {
    const y = year([spend(5, 20, 300), spend(6, 3, 500)])
    expect(y?.partial).toBe(true)
    expect(y?.firstMonth).toBe('2026-05')
  })

  it('does not call a price that moves around a repeat charge', () => {
    const rows = [1, 2, 3, 4, 5, 6].map(m => spend(m, 2, m * 100, 'Food', { description: 'Grab' }))
    expect(repeatCharges(rows, valueOf, v => v)).toEqual([])
  })
})

describe('opened before the year is over', () => {
  /** December 28, in the evening, with that day logged. */
  const evening = new Date(2026, 11, 28, 20)
  const rows = () => {
    const steady = steadyYear().filter(t => !(t.date ?? '').startsWith('2026-12') || t.type === 'inflow')
    return [...steady, spend(12, 5, 700, 'Food', { description: 'Jollibee' }), spend(12, 28, 25000, 'Travel')]
  }
  const y = year(rows(), { now: evening }) as YearRecap
  const whole = year(rows()) as YearRecap

  it('counts everything up to now', () => {
    expect(y.running).toBe('2026-12')
    expect(y.activeMonths).toBe(12)
    expect(y.months[11].spent).toBe(25700)
    expect(y.spent).toBe(whole.spent)
    expect(y.biggest).toMatchObject({ amount: 25000, month: '2026-12', day: 28 })
    expect(y.categories.find(c => c.name === 'Travel')?.amount).toBe(25000)
    expect(y.transactionCount).toBe(rows().length)
  })

  it('counts the days to today, and today only once something is in it', () => {
    expect(y.trackedDays).toBe(362)
    const without = rows().filter(t => t.category !== 'Travel')
    expect(year(without, { now: evening })?.trackedDays).toBe(361)
    expect(whole.trackedDays).toBe(365)
    expect(whole.running).toBeNull()
  })

  it('never calls part of a month the lightest, and can call it the heaviest', () => {
    const quiet = rows().filter(t => t.category !== 'Travel')
    const early = year(quiet, { now: evening }) as YearRecap
    expect(early.lightest?.label).toBe('January')
    expect((year(quiet) as YearRecap).lightest?.label).toBe('December')
    expect(y.peak?.label).toBe('December')
  })

  it('keeps part of a month out of the averages and the plan', () => {
    const quiet = year(
      rows().filter(t => t.category !== 'Travel'),
      { now: evening },
    ) as YearRecap
    expect(quiet.usualMonth).toBe(20977)
    expect(quiet.avgMonth).toBeCloseTo((6 * 20977 + 5 * 22977) / 11, 2)
    expect(quiet.secondHalfAvg).toBe(22977)
    expect(quiet.grew).toEqual({ name: 'Food', pct: 25 })
    expect(planCandidates(quiet, fmt).find(m => m.kind === 'cap')?.limit).toBe(7000)
  })

  it('says a month went over at once, and that it stayed under only once it is over', () => {
    const categories = [{ name: 'Food', type: 'expense', budget: 9000 }] as Category[]
    const under = year(rows(), { now: evening, categories }) as YearRecap
    expect(under.months[11].onBudget).toBeNull()
    expect(under.budgets).toEqual({ tracked: 11, onBudget: 6 })
    expect((year(rows(), { categories }) as YearRecap).budgets).toEqual({ tracked: 12, onBudget: 7 })
    const over = year([...rows(), spend(12, 20, 9000)], { now: evening, categories }) as YearRecap
    expect(over.months[11].onBudget).toBe(false)
    expect(over.budgets).toEqual({ tracked: 12, onBudget: 6 })
  })

  it('ends net worth on today’s figure, without what is scheduled after it', () => {
    // Today's figure has the scheduled row in it already, as an account's balance does.
    const more = [...rows(), spend(12, 31, 400)]
    const nw = (year(more, { now: evening, netWorthNow: 9600 }) as YearRecap).netWorth
    expect(nw?.end).toBe(10000)
    expect((year(more, { netWorthNow: 9600 }) as YearRecap).netWorth?.end).toBe(9600)
  })

  it('has a story for someone who began this month', () => {
    const y1 = year([spend(12, 20, 300), spend(12, 22, 500)], { now: evening }) as YearRecap
    expect(y1.activeMonths).toBe(1)
    expect(y1.usualMonth).toBe(800)
    expect(y1.peak?.label).toBe('December')
    expect(y1.lightest).toBeNull()
  })
})

describe('personality', () => {
  it('always has one, and only names known ones', () => {
    for (const rows of [steadyYear(), [spend(3, 3, 100)]]) {
      const y = year(rows) as YearRecap
      const p = yearPersonality(y, fmt)
      expect(YEAR_PERSONALITY_KEYS).toContain(p.top.key)
    }
  })

  it('gives a thin year the Fresh Start', () => {
    expect(yearPersonality(year([spend(3, 3, 100)]) as YearRecap, fmt).top.key).toBe('fresh')
  })

  it('reads a year that kept a third as The Saver or better', () => {
    const p = yearPersonality(year(steadyYear()) as YearRecap, fmt)
    expect(p.top.key).not.toBe('fresh')
    expect(p.runnerUp).not.toBeNull()
  })
})

describe('the game plan', () => {
  const y = year(steadyYear()) as YearRecap

  it('offers at most three moves, one of each kind', () => {
    const plan = gamePlan(y, fmt)
    expect(plan.length).toBeGreaterThan(0)
    expect(plan.length).toBeLessThanOrEqual(3)
    expect(new Set(plan.map(m => m.kind)).size).toBe(plan.length)
  })

  it('caps the category that grew, at a round figure under its usual month', () => {
    const cap = planCandidates(y, fmt).find(m => m.kind === 'cap')
    expect(cap?.category).toBe('Food')
    expect(cap?.limit).toBe(9000)
  })

  it('does not cap a category already budgeted under that', () => {
    expect(planCandidates(y, fmt, { budgets: { Food: 7000 } }).some(m => m.kind === 'cap')).toBe(false)
  })

  it('lists the repeat charges and plans for the heavy month', () => {
    const kinds = planCandidates(y, fmt).map(m => m.kind)
    expect(kinds).toContain('repeats')
    expect(kinds).toContain('fund')
  })

  it('checks a month against the plan', () => {
    const plan = gamePlan(y, fmt)
    const progress = planProgress(plan, { categories: [{ name: 'Food', amount: 7500 }], net: 0 }, fmt)
    expect(progress.find(p => p.kind === 'cap')?.ok).toBe(true)
    expect(progress.find(p => p.kind === 'fund')?.ok).toBe(false)
    expect(progress.find(p => p.kind === 'repeats')?.ok).toBeNull()
  })
})

describe('when it shows', () => {
  it('opens on December 26 with the year still going, and is on Home to January 14', () => {
    expect(wrappedYear(new Date(2026, 11, 25, 23, 59))).toBe(2025)
    expect(yearWrappedOnHome(new Date(2026, 11, 25, 23, 59))).toBe(false)
    expect(wrappedYear(new Date(2026, 11, 26))).toBe(2026)
    expect(yearWrappedOnHome(new Date(2026, 11, 26))).toBe(true)
    expect(yearWrappedOnHome(new Date(2026, 11, 31))).toBe(true)
    expect(wrappedYear(NOW)).toBe(2026)
    expect(yearWrappedOnHome(new Date(2027, 0, 14))).toBe(true)
    expect(yearWrappedOnHome(new Date(2027, 0, 15))).toBe(false)
  })

  it('takes the middle of the months', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([1, 2, 3, 4])).toBe(2.5)
    expect(median([])).toBe(0)
  })
})
