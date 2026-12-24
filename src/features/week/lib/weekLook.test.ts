import { describe, expect, it } from 'vitest'

import { mondayOf, roundUp, spentOn, weekLook } from './weekLook'

import type { WeekInput } from './weekLook'
import type { WeekTry } from './weekTry'
import type { Category, Transaction } from '@/types'

/** Weeks counted back from the one looked at, Dec 14 to 20: 0 is that one, 1 the one before. */
const MONDAY = new Date(2026, 11, 14)
const NOW = new Date(2026, 11, 21, 9, 5)
let id = 0
const tx = (weeksAgo: number, day: number, category: string, amount: number, over: Partial<Transaction> = {}) =>
  ({
    id: ++id,
    type: 'expense',
    amount,
    category,
    description: category,
    account: 'Cash',
    date: new Date(2026, 11, 14 - weeksAgo * 7 + day, 12).toISOString(),
    ...over,
  }) as Transaction
/** The same week, so many times over: weeks 1 to `n`. */
const usually = (n: number, rows: Array<[number, string, number]>) =>
  Array.from({ length: n }, (_, i) => rows.map(([day, c, a]) => tx(i + 1, day, c, a))).flat()
/** An entry long ago, so every week looked at is a whole one. */
const longAgo = tx(12, 0, 'Food', 1)
const categories = ['Food', 'Shopping', 'Transpo', 'Health', 'Coffee', 'Others'].map(
  (name, i) => ({ id: i, name, type: 'expense' }) as Category,
)
const look = (transactions: Transaction[], over: Partial<WeekInput> = {}) =>
  weekLook({
    transactions: [longAgo, ...transactions],
    categories,
    week: MONDAY,
    currency: 'PHP',
    priceOf: t => t.amount,
    now: NOW,
    ...over,
  })

/** Food 3,000 over three days, Shopping 1,000 over two. */
const USUAL: Array<[number, string, number]> = [
  [0, 'Food', 1000],
  [2, 'Food', 1000],
  [4, 'Food', 1000],
  [1, 'Shopping', 500],
  [5, 'Shopping', 500],
]
const thisWeek = (rows: Array<[number, string, number]>) => rows.map(([d, c, a]) => tx(0, d, c, a))

describe('the week it looks at', () => {
  it('runs Monday to Sunday, whichever day is asked for', () => {
    for (const d of [14, 17, 20]) expect(mondayOf(new Date(2026, 11, d, 23, 59)).getDate()).toBe(14)
    expect(mondayOf(new Date(2026, 11, 21)).getDate()).toBe(21)
  })

  it('says nothing of a week that is still running', () => {
    const rows = [...usually(4, USUAL), ...thisWeek(USUAL)]
    expect(look(rows, { now: new Date(2026, 11, 20, 23) })).toBeNull()
    expect(look(rows)).not.toBeNull()
  })

  it('takes Sunday night and leaves Monday morning', () => {
    const sunday = tx(0, 6, 'Food', 100, { date: new Date(2026, 11, 20, 23, 59).toISOString() })
    const monday = tx(0, 7, 'Food', 900, { date: new Date(2026, 11, 21, 0, 1).toISOString() })
    expect(look([...usually(4, USUAL), ...thisWeek(USUAL), sunday, monday])!.spent).toBe(4100)
  })
})

describe('a usual week', () => {
  it('needs three whole weeks before it', () => {
    expect(look([...usually(2, USUAL), ...thisWeek(USUAL)])).toBeNull()
    expect(look([...usually(3, USUAL), ...thisWeek(USUAL)])!.usual).toBe(4000)
  })

  it('leaves out the week the ledger began in the middle of', () => {
    // Three weeks, the first of them begun on a Wednesday.
    const rows = [...usually(2, USUAL), tx(3, 2, 'Food', 500), ...thisWeek(USUAL)]
    expect(weekLook({ transactions: rows, categories, week: MONDAY, priceOf: t => t.amount, now: NOW })).toBeNull()
  })

  it('does not count a week with nothing logged as a free one', () => {
    const rows = usually(6, USUAL).filter(
      t => Date.parse(t.date) < +new Date(2026, 11, 7) || Date.parse(t.date) >= +MONDAY,
    )
    expect(look([...rows, ...thisWeek(USUAL)])!.usual).toBe(4000)
  })

  it('is not thrown by one new phone', () => {
    const rows = [...usually(6, USUAL), tx(3, 3, 'Shopping', 40000), ...thisWeek(USUAL)]
    expect(look(rows)).toMatchObject({ usual: 4000, size: 'usual' })
  })
})

describe('what it says', () => {
  it('calls a week near its usual ordinary, and explains nothing', () => {
    const w = look([...usually(5, USUAL), ...thisWeek(USUAL), tx(0, 3, 'Shopping', 500)])!
    expect(w).toMatchObject({ spent: 4500, usual: 4000, size: 'usual', rows: [], idea: null })
  })

  it('names what made a week dearer, and what went the other way', () => {
    const w = look([
      ...usually(5, USUAL),
      ...thisWeek([
        [0, 'Food', 1000],
        [2, 'Food', 1000],
        [1, 'Shopping', 1500],
        [3, 'Shopping', 1500],
        [5, 'Shopping', 1000],
      ]),
    ])!
    expect(w).toMatchObject({ spent: 6000, usual: 4000, size: 'more' })
    expect(w.rows.map(r => [r.name, r.more, r.by])).toEqual([
      ['Shopping', true, 3000],
      ['Food', false, 1000],
    ])
    expect(w.rows[0].reason).not.toBe('')
  })

  it('names what made one cheaper', () => {
    const w = look([
      ...usually(5, USUAL),
      ...thisWeek([
        [0, 'Food', 1000],
        [1, 'Shopping', 1000],
      ]),
    ])!
    expect(w.size).toBe('less')
    expect(w.rows.map(r => [r.name, r.more])).toEqual([['Food', false]])
    expect(w.idea).toBeNull()
  })

  it('never blames bills, installments or a trip, and says them beside it', () => {
    const w = look(
      [
        ...usually(5, USUAL),
        ...thisWeek(USUAL),
        tx(0, 1, 'Rent', 9000, { recurringId: 4 }),
        tx(0, 1, 'Bills', 1200, { description: 'Fibre plan' }),
        tx(0, 2, 'Food', 7500, { tags: ['baguio'], outsideLimits: true }),
      ],
      {
        recurring: [{ name: 'Fibre Plan', type: 'expense', active: true }],
        trips: [{ tag: 'baguio', outside: true }],
      },
    )!
    expect(w).toMatchObject({ spent: 4000, size: 'usual' })
    expect(w.apart).toEqual([
      { what: 'bills', amount: 10200 },
      { what: 'trip', tag: 'baguio', amount: 7500 },
    ])
  })

  it('takes money back off what it was for', () => {
    expect(look([...usually(5, USUAL), ...thisWeek(USUAL), tx(0, 3, 'Shopping', -500, { refundOf: 'x' })])!.spent).toBe(
      3500,
    )
  })
})

/** Shopping three times over what it usually comes to. */
const DEAR = thisWeek([
  [0, 'Food', 1000],
  [2, 'Food', 1000],
  [4, 'Food', 1000],
  [1, 'Shopping', 1500],
  [3, 'Shopping', 1500],
])
const answer = (over: Partial<WeekTry>): WeekTry => ({
  week: '2026-12-21',
  category: 'Shopping',
  limit: 1000,
  currency: 'PHP',
  answer: 'yes',
  ...over,
})

describe('what to try', () => {
  it('is the category that ran over, back at its usual', () => {
    expect(look([...usually(5, USUAL), ...DEAR])!.idea).toEqual({ category: 'Shopping', limit: 1000 })
  })

  it('is nothing for one big thing bought once', () => {
    const rows = [...usually(5, USUAL), ...thisWeek(USUAL), tx(0, 3, 'Coffee', 5000)]
    expect(look(rows)!.idea).toBeNull()
  })

  it('is never medicine, and coffee is not a fee', () => {
    const week = (c: string) => {
      const swap = (t: Transaction) => (t.category === 'Shopping' ? { ...t, category: c } : t)
      return look([...usually(5, USUAL), ...DEAR].map(swap))!
    }
    expect(week('Health').idea).toBeNull()
    expect(week('Others').idea).toBeNull()
    expect(week('Coffee').idea).toEqual({ category: 'Coffee', limit: 1000 })
  })

  it('leaves a category alone for a month after "Not this week"', () => {
    const rows = [...usually(5, USUAL), ...DEAR]
    expect(look(rows, { tries: [answer({ week: '2026-12-07', answer: 'no' })] })!.idea).toBeNull()
    expect(look(rows, { tries: [answer({ week: '2026-11-16', answer: 'no' })] })!.idea).not.toBeNull()
  })

  it('still stands once it is answered', () => {
    expect(look([...usually(5, USUAL), ...DEAR], { tries: [answer({ answer: 'no' })] })!.idea).not.toBeNull()
  })
})

describe('how it went', () => {
  const rows = [...usually(5, USUAL), ...thisWeek(USUAL)]
  it('says whether it happened, to the peso', () => {
    const at = (limit: number) => look(rows, { tries: [answer({ week: '2026-12-14', limit })] })!.tried
    expect(at(1000)).toEqual({ category: 'Shopping', limit: 1000, spent: 1000, kept: true })
    expect(at(999)!.kept).toBe(false)
  })

  it('says nothing of one turned down, or set in another currency', () => {
    expect(look(rows, { tries: [answer({ week: '2026-12-14', answer: 'no' })] })!.tried).toBeNull()
    expect(look(rows, { tries: [answer({ week: '2026-12-14', currency: 'USD' })] })!.tried).toBeNull()
  })

  it('does not name the category twice', () => {
    const w = look([...usually(5, USUAL), ...DEAR], { tries: [answer({ week: '2026-12-14' })] })!
    expect(w.tried!.kept).toBe(false)
    expect(w.rows.some(r => r.name === 'Shopping')).toBe(false)
  })

  it('gives what was just tried a week off', () => {
    const rows = [...usually(5, USUAL), ...DEAR]
    expect(look(rows, { tries: [answer({ week: '2026-12-14' })] })!.idea).toBeNull()
    expect(look(rows, { tries: [answer({ week: '2026-12-07' })] })!.idea).not.toBeNull()
  })
})

it('adds up what is being tried from this Monday on', () => {
  const rows = [
    tx(0, 6, 'Food', 900),
    tx(-1, 0, 'Food', 300),
    tx(-1, 1, 'Food', 400, { description: 'Meal plan' }),
    tx(-1, 1, 'Food', 5000, { outsideLimits: true }),
    tx(-1, 2, 'Shopping', 700),
  ]
  const recurring = [{ name: 'Meal plan', type: 'expense' as const, active: true }]
  expect(
    spentOn({ category: 'Food', transactions: rows, recurring, week: new Date(2026, 11, 23), priceOf: t => t.amount }),
  ).toBe(300)
})

describe('roundUp', () => {
  it.each([
    [1340, 1400],
    [1000, 1000],
    [7420, 7500],
    [5000, 5000],
    [340, 340],
    [341, 350],
    [96, 100],
    [0, 0],
  ])('%d is %d', (v, to) => expect(roundUp(v)).toBe(to))
})

it('is quick on five thousand entries', () => {
  const rows = Array.from({ length: 5000 }, (_, i) => tx(Math.floor(i / 60), i % 7, ['Food', 'Shopping'][i % 2], 100))
  const t0 = performance.now()
  look(rows)
  expect(performance.now() - t0).toBeLessThan(500)
})
