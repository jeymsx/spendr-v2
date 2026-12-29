import { describe, expect, it } from 'vitest'

import { yearSlides } from './year/yearData'
import { yearLine, yearLines } from './yearLine'
import { buildYearRecap } from './yearRecap'

import type { YearWrapped } from './year/yearData'
import type { YearLine } from './yearLine'
import type { Transaction } from '@/types'

/**
 * The year's one line. Each candidate is tried just inside its floor and just
 * outside it, and its words are checked against the figures they were made of.
 * "Now" is 2 January 2027, so 2026 is the finished year.
 */

const NOW = new Date(2027, 0, 2, 10)
const fmt = (v: number) => `₱${Math.round(v).toLocaleString('en-US')}`
const at = (m: number, d: number, y = 2026) => new Date(y, m - 1, d, 12).toISOString()
let n = 0
const spend = (m: number, d: number, amount: number, category: string, more: Partial<Transaction> = {}) =>
  ({
    txId: `t${n++}`,
    type: 'expense',
    amount,
    category,
    description: category,
    account: 'Cash',
    date: at(m, d),
    ...more,
  }) as Transaction
const earn = (m: number, d: number, amount: number) =>
  ({
    txId: `t${n++}`,
    type: 'inflow',
    amount,
    category: 'Salary',
    description: 'Salary',
    account: 'Cash',
    date: at(m, d),
  }) as Transaction
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const each = (work: (m: number) => Transaction[], months = MONTHS) => months.flatMap(work)

const lines = (transactions: Transaction[], personality?: string, now = NOW): YearLine[] => {
  const recap = buildYearRecap({ year: 2026, transactions, now, priceOf: t => t.amount ?? 0 })
  return recap ? yearLines({ recap, transactions, personality, fmt, priceOf: t => t.amount ?? 0, now }) : []
}
const find = (key: YearLine['key'], ...a: Parameters<typeof lines>) => lines(...a).find(l => l.key === key)

/** Months that differ by enough that "every month was alike" is never the answer. */
const uneven = (m: number) => spend(m, 28, m % 2 ? 1000 : 4000, 'Gadgets')

describe('kept', () => {
  const year = (kept: (m: number) => number, more: Transaction[] = []) => [
    ...each(m => [earn(m, 1, 20000), spend(m, 2, 20000 - kept(m), 'Food')]),
    ...more,
  ]

  it('says how much more was kept by the end, and the two figures it is the difference of', () => {
    const l = find(
      'kept',
      year(m => (m <= 3 ? 3200 : m >= 10 ? 5000 : 4000)),
    )!
    expect(l.text).toBe('By December, you kept ₱1,800 more a month.')
    expect(l.sub).toBe('₱3,200 a month from January to March, ₱5,000 from October to December')
  })

  it('waits for a month to be over before it counts it', () => {
    const rows = year(m => (m <= 3 ? 3200 : m >= 9 ? 5000 : 4000)).filter(t => t.date !== at(12, 2))
    const l = find('kept', rows, undefined, new Date(2026, 11, 28, 20))!
    expect(l.text).toBe('By November, you kept ₱1,800 more a month.')
  })

  it('is not one good December', () => {
    expect(
      find(
        'kept',
        year(() => 3200, [earn(12, 15, 20000)]),
      ),
    ).toBeUndefined()
  })

  it('says nothing of keeping less, or of starting from nothing', () => {
    expect(
      find(
        'kept',
        year(m => (m <= 3 ? 5000 : 3200)),
      ),
    ).toBeUndefined()
    expect(
      find(
        'kept',
        year(m => (m <= 3 ? -500 : 5000)),
      ),
    ).toBeUndefined()
  })

  it('needs pay logged in the months it compares', () => {
    const rows = year(m => (m <= 3 ? 3200 : 5000)).filter(t => !(t.type === 'inflow' && t.date === at(2, 1)))
    expect(find('kept', rows)).toBeUndefined()
  })

  it('leaves out the month a ledger began in the middle of', () => {
    const rows = [
      earn(4, 20, 9000),
      ...each(m => [earn(m, 1, 20000), spend(m, 2, m <= 7 ? 17000 : 14000, 'Food')], [5, 6, 7, 8, 9, 10, 11, 12]),
    ]
    expect(find('kept', rows)!.sub).toContain('from May to July')
  })

  it('needs six whole months', () => {
    const rows = each(m => [earn(m, 1, 20000), spend(m, 2, m <= 10 ? 17000 : 14000, 'Food')], [8, 9, 10, 11, 12])
    expect(find('kept', rows)).toBeUndefined()
  })
})

describe('eased', () => {
  const year = (category: string, before: number, after: number) =>
    each(m => [spend(m, 3, 9000, 'Food'), spend(m, 9, m <= 6 ? before : after, category)])

  it('names what came down after June', () => {
    const l = find('eased', year('Shopping', 3000, 1800))!
    expect(l.text).toBe('You spent 40% less on Shopping after June.')
    expect(l.sub).toBe('₱3,000 a month before, ₱1,800 a month after')
  })

  it('needs a quarter off, and an amount that shows', () => {
    expect(find('eased', year('Shopping', 3000, 2300))).toBeUndefined()
    expect(find('eased', year('Shopping', 200, 100))).toBeUndefined()
  })

  it('is not a debt paid down slower, though coffee is not a fee', () => {
    expect(find('eased', year('Debt payment', 3000, 1500))).toBeUndefined()
    expect(find('eased', year('Others', 3000, 1500))).toBeUndefined()
    expect(find('eased', year('Coffee', 3000, 1500))).toBeDefined()
  })

  it('is not one big month, or a category that was renamed', () => {
    const rows = each(m => [spend(m, 3, 9000, 'Food'), spend(m, 9, m === 2 ? 20000 : 500, 'Shopping')])
    expect(find('eased', rows)).toBeUndefined()
    expect(
      find(
        'eased',
        each(m => [spend(m, 3, 9000, 'Food'), ...(m <= 6 ? [spend(m, 9, 3000, 'Shopping')] : [])]),
      ),
    ).toBeUndefined()
  })
})

describe('arrived', () => {
  /** A place visited from May 14, so many times a month. */
  const visits = (months: number[], each: number, name = 'Kanto Brew', more: Partial<Transaction> = {}) =>
    months.flatMap(m =>
      Array.from({ length: each }, (_, i) => spend(m, 14 + i, 150, 'Coffee', { description: name, ...more })),
    )
  const rest = each(m => [spend(m, 3, 3000, 'Food', { description: 'Groceries' }), uneven(m)])

  it('counts from the first time, and names both ends', () => {
    const l = find('arrived', [...rest, ...visits([5, 6, 7, 8], 3)])!
    expect(l.text).toBe('You first logged Kanto Brew in May, then 11 more times.')
    expect(l.sub).toBe('The first on May 14, the latest on August 16')
  })

  it('shortens a long name rather than losing the count', () => {
    const long = 'The Neighborhood Bakery and Coffee Roasters, Katipunan Avenue branch'
    const l = find('arrived', [...rest, ...visits([5, 6, 7, 8], 3, long)])!
    expect(l.text).toBe('You first logged The Neighborhood Bakery and Coffee… in May, then 11 more times.')
  })

  it('needs ten, over three months', () => {
    expect(find('arrived', [...rest, ...visits([5, 6, 7], 3)])).toBeUndefined()
    expect(find('arrived', [...rest, ...visits([5, 6], 6)])).toBeUndefined()
  })

  it('is not somewhere known from another year, however it was typed', () => {
    const before = spend(3, 1, 150, 'Coffee', { description: 'KANTO BREW', date: at(3, 1, 2025) })
    expect(find('arrived', [before, ...rest, ...visits([5, 6, 7, 8], 3)])).toBeUndefined()
  })

  it('is not somewhere that was only new to the ledger', () => {
    const late = each(m => [spend(m, 3, 3000, 'Food', { description: 'Groceries' })], [4, 5, 6, 7, 8, 9])
    expect(find('arrived', [...late, ...visits([5, 6, 7, 8], 3)])).toBeUndefined()
  })

  it('is not the go-to place, a bill, or a category', () => {
    expect(find('arrived', [...rest, ...visits([5, 6, 7, 8], 5)])).toBeUndefined()
    expect(find('arrived', [...rest, ...visits([5, 6, 7, 8], 3, 'Gym', { recurringId: 4 })])).toBeUndefined()
    expect(find('arrived', [...rest, ...visits([5, 6, 7, 8], 3, 'Coffee')])).toBeUndefined()
  })

  it('does not count a visit that was paid back in full', () => {
    const rows = visits([5, 6, 7, 8], 3)
    const back = [0, 1, 2].map(i => spend(9, 1, -150, 'Coffee', { description: 'Kanto Brew', refundOf: rows[i].txId }))
    expect(find('arrived', [...rest, ...rows, ...back])).toBeUndefined()
  })
})

describe('trip', () => {
  const rest = each(m => [spend(m, 3, 3000, 'Food'), uneven(m)])
  const trip = (days: number[], amount: number, more: Partial<Transaction> = {}) =>
    days.map(d => spend(12, d, amount, 'Food', { tags: ['baguio'], outsideLimits: true, ...more }))

  it('says what it came to and when', () => {
    const l = find('trip', [...rest, ...trip([19, 20, 21], 2500)])!
    expect(l.text).toBe('₱7,500 of your year went to #baguio.')
    expect(l.sub).toBe('3 entries, December 19 to 21')
  })

  it('takes off what came back', () => {
    const rows = trip([19, 20, 21], 2500)
    const back = spend(12, 22, -500, 'Food', { tags: ['baguio'], outsideLimits: true, refundOf: rows[0].txId })
    expect(find('trip', [...rest, ...rows, back])!.text).toBe('₱7,000 of your year went to #baguio.')
  })

  it('is not a label on everyday entries, nor a small one', () => {
    expect(find('trip', [...rest, ...trip([19, 20, 21], 2500, { outsideLimits: false })])).toBeUndefined()
    const mixed = spend(2, 3, 100, 'Food', { tags: ['baguio'] })
    expect(find('trip', [...rest, mixed, ...trip([19, 20, 21], 2500)])).toBeUndefined()
    expect(find('trip', [...rest, ...trip([19, 20, 21], 100)])).toBeUndefined()
    expect(find('trip', [...rest, ...trip([19, 20], 5000)])).toBeUndefined()
  })
})

describe('steady', () => {
  const year = (amount: (m: number) => number, months = MONTHS) => each(m => [spend(m, 1, amount(m), 'Food')], months)

  it('is true of every month', () => {
    const l = find(
      'steady',
      year(m => (m === 5 ? 11360 : m === 9 ? 9200 : 10000)),
    )!
    // 13.6% over: "within 13%" would not be so.
    expect(l.text).toBe('Every month came within 14% of your usual one.')
    expect(l.sub).toBe('Between ₱9,200 and ₱11,360, 12 months in all')
  })

  it('ends at fifteen', () => {
    expect(
      find(
        'steady',
        year(m => (m === 5 ? 11500 : 10000)),
      )!.text,
    ).toContain('15%')
    expect(
      find(
        'steady',
        year(m => (m === 5 ? 11510 : 10000)),
      ),
    ).toBeUndefined()
  })

  it('is not said of half a year, a year with a hole in it, or half a month', () => {
    expect(
      find(
        'steady',
        year(() => 10000, [1, 2, 3, 4, 5, 6, 7]),
      ),
    ).toBeUndefined()
    expect(
      find(
        'steady',
        year(() => 10000, [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12]),
      ),
    ).toBeUndefined()
    expect(
      find('steady', [spend(3, 20, 10000, 'Food'), ...year(() => 10000, [4, 5, 6, 7, 8, 9, 10, 11, 12])]),
    ).toBeUndefined()
  })
})

describe('streak', () => {
  const run = (from: number, days: number, more: Partial<Transaction> = {}) =>
    Array.from({ length: days }, (_, i) => spend(3, from + i, 100, 'Food', more))
  const rest = each(m => [uneven(m)])

  it('counts the longest, across months', () => {
    const l = find('streak', [...rest, ...run(20, 16)])!
    expect(l.text).toBe('You logged 16 days in a row.')
    expect(l.sub).toBe('March 20 to April 4')
  })

  it('needs two weeks, with no day missing', () => {
    expect(find('streak', [...rest, ...run(2, 13)])).toBeUndefined()
    expect(find('streak', [...rest, ...run(2, 10), ...run(13, 10)])).toBeUndefined()
  })

  it('does not count what posts itself', () => {
    expect(find('streak', [...rest, ...run(1, 20, { recurringId: 3 })])).toBeUndefined()
  })

  it('steps aside when it was the whole year, which the days slide says', () => {
    expect(find('streak', run(1, 306))).toBeUndefined()
  })
})

describe('weekday', () => {
  /** One thing every day of 2026, and `extra` more on each of one weekday. */
  const year = (dow: number, extra: number) => {
    const rows: Transaction[] = []
    for (let i = 0; i < 365; i++) {
      const day = new Date(2026, 0, 1 + i, 12)
      const times = 1 + (day.getDay() === dow ? extra : 0)
      for (let k = 0; k < times; k++) rows.push(spend(1, 1 + i, 100, 'Food'))
    }
    return rows
  }

  it('names the day, by how often', () => {
    const l = find('weekday', year(5, 1))!
    expect(l.text).toBe('You bought more on Fridays than on any other day.')
    // 52 Fridays in 2026, two each.
    expect(l.sub).toBe('104 of 417 purchases')
  })

  it('says nothing when the days are alike', () => expect(find('weekday', year(5, 0))).toBeUndefined())

  it('does not tell a Weekender about Saturdays', () => {
    expect(find('weekday', year(6, 1))).toBeDefined()
    expect(find('weekday', year(6, 1), 'weekender')).toBeUndefined()
    expect(find('weekday', year(5, 1), 'weekender')).toBeDefined()
  })
})

describe('the one that is said', () => {
  it('is none for a year with little in it, and the slide is left out', () => {
    const few = [spend(11, 3, 200, 'Food'), spend(11, 9, 500, 'Shopping'), spend(12, 1, 90, 'Food')]
    expect(lines(few)).toEqual([])
    const recap = buildYearRecap({ year: 2026, transactions: few, now: NOW, priceOf: t => t.amount ?? 0 })!
    expect(yearLine({ recap, transactions: few, fmt, now: NOW })).toBeNull()
    const w = (line: YearLine | null) => ({ recap, line, plan: [] }) as unknown as YearWrapped
    expect(yearSlides(w(null))).not.toContain('line')
    const ids = yearSlides(w({ key: 'streak', text: '', sub: '', score: 1 }))
    expect(ids.slice(ids.indexOf('personality'))).toEqual(['personality', 'line', 'outro', 'cards'])
  })

  it('is the most notable of several, and every one is a sentence with figures', () => {
    const rows = [
      ...each(m => [earn(m, 1, 20000), spend(m, 2, m <= 6 ? 15000 : 11000, 'Food')]),
      ...Array.from({ length: 20 }, (_, i) => spend(3, 1 + i, 50, 'Transpo')),
    ]
    const all = lines(rows)
    expect(all.length).toBeGreaterThan(1)
    expect(all.map(l => l.score)).toEqual(all.map(l => l.score).sort((a, b) => b - a))
    for (const l of all) {
      expect(l.text).toMatch(/^[A-Z₱#].*\.$/)
      expect(l.sub).toMatch(/\d/)
      expect(l.text + l.sub).not.toMatch(/NaN|undefined|—|-₱/)
    }
  })

  it('reads only months that are over', () => {
    const rows = each(m => [earn(m, 1, 20000), spend(m, 2, m <= 3 ? 17000 : 14000, 'Food')])
    const l = find('kept', rows, undefined, new Date(2026, 11, 24, 9))!
    expect(l.text).toMatch(/^By November/)
    expect(l.sub).toContain('from September to November')
  })
})
