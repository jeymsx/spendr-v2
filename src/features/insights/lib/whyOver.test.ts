import { describe, expect, it } from 'vitest'

import { whyFoot, whyOver, whyTitle } from './whyOver'

import type { WhyInput } from './whyOver'
import type { Category, Transaction } from '@/types'

const NOW = new Date(2026, 11, 10, 12)
let id = 0
const cat = (name: string, budget = 0): Category => ({ id: ++id, name, type: 'expense', budget, color: '', icon: '' })
const spend = (
  category: string,
  amount: number,
  m: number,
  d: number,
  more: Partial<Transaction> = {},
): Transaction => ({
  id: ++id,
  type: 'expense',
  category,
  amount,
  date: new Date(2026, m - 1, d, 10).toISOString(),
  account: 'Wallet',
  ...more,
})
const pay = (m: number, d: number, amount = 24000): Transaction => ({
  id: ++id,
  type: 'inflow',
  category: 'Income',
  description: 'Salary',
  amount,
  date: new Date(2026, m - 1, d, 9).toISOString(),
  account: 'Wallet',
})
/** The same rows in each of the months from August to October, with July before them so none is the first. */
const usually = (rows: Array<[string, number, number]>): Transaction[] => [
  spend('Rent', 1, 7, 28),
  ...[8, 9, 10].flatMap(m => rows.map(([c, amount, d]) => spend(c, amount, m, d))),
]
const why = (transactions: Transaction[], over: Partial<WhyInput> = {}) =>
  whyOver({ transactions, categories: [], month: '2026-11', priceOf: t => t.amount, now: NOW, ...over })

describe('when it has something to say', () => {
  const base = usually([
    ['Rent', 10000, 5],
    ['Food', 500, 8],
    ['Food', 500, 20],
  ])

  it('says nothing about an ordinary month', () => {
    expect(why([...base, spend('Rent', 10000, 11, 5), spend('Food', 1200, 11, 9)])).toBeNull()
  })

  it('says nothing until there are two full months to call usual', () => {
    const rows = [spend('Food', 500, 9, 20), spend('Food', 500, 10, 8), spend('Food', 9000, 11, 8)]
    expect(why(rows)).toBeNull()
    // September is the month it starts in, so only October would count: with August it is two.
    expect(why([spend('Food', 500, 8, 20), ...rows])?.over).toBe(8500)
  })

  it('waits for a month still running to pass a whole one', () => {
    const rows = [...usually([['Food', 9000, 20]]), spend('Food', 9000, 11, 20)]
    expect(why([...rows, spend('Food', 8000, 12, 3)], { month: '2026-12' })).toBeNull()
    const over = why([...rows, spend('Food', 12000, 12, 3)], { month: '2026-12' })
    expect(over).toMatchObject({ running: true, over: 3000 })
    expect(whyTitle(over!, NOW)).toBe('Why December is ₱3,000 over usual')
  })

  it('leaves out what is only scheduled', () => {
    const rows = [...usually([['Food', 5000, 20]]), spend('Food', 5000, 11, 20)]
    expect(why([...rows, spend('Food', 9000, 12, 28)], { month: '2026-12' })).toBeNull()
  })
})

describe('over your limits', () => {
  it('goes by the limits when there are any, and adds up', () => {
    const w = why([spend('Shopping', 5900, 11, 16), spend('Food', 6100, 11, 9), spend('Fun', 300, 11, 9)], {
      categories: [cat('Shopping', 3000), cat('Food', 5000), cat('Fun', 1000), cat('Travel')],
    })
    expect(w).toMatchObject({ than: 'limits', over: 3300, rest: -700 })
    expect(w?.rows.map(r => [r.name, r.over])).toEqual([
      ['Shopping', 2900],
      ['Food', 1100],
    ])
    expect(whyTitle(w!, NOW)).toBe('Why November went ₱3,300 over your limits')
    expect(whyFoot(w!)).toBe('Your other limits had ₱700 left.')
  })

  it('goes by the usual when the limits held', () => {
    const w = why(
      [
        ...usually([
          ['Food', 4000, 8],
          ['Travel', 1000, 9],
        ]),
        spend('Food', 4000, 11, 8),
        spend('Travel', 12000, 11, 14),
      ],
      { categories: [cat('Food', 5000), cat('Travel')] },
    )
    expect(w).toMatchObject({ than: 'usual', over: 11000, rest: 0 })
    expect(w?.rows.map(r => r.name)).toEqual(['Travel'])
    expect(whyFoot(w!)).toBeNull()
  })

  it('counts an installment plan once, in full, in the month it was bought', () => {
    const plan = [1, 2, 3].map(n =>
      spend('Shopping', 2000, 10 + n > 12 ? 12 : 10 + n, n === 3 ? 28 : 16, {
        description: `Phone (${n}/3)`,
        installmentId: 'p1',
        installmentTotal: 3,
      } as Partial<Transaction>),
    )
    const limits = { categories: [cat('Shopping', 3000)] }
    const w = why(plan, limits)
    expect(w).toMatchObject({ over: 3000, rows: [{ name: 'Shopping', reason: 'All of it on Nov 16' }] })
    expect(why(plan, { ...limits, month: '2026-12' })).toBeNull()
  })

  it('counts what was carried in from the month before', () => {
    const food = { ...cat('Food', 5000), rollover: true, rolloverFrom: '2026-10' }
    const rows = [spend('Food', 4000, 10, 9), spend('Food', 5900, 11, 9)]
    expect(why(rows, { categories: [food] })).toBeNull()
    expect(why([...rows, spend('Food', 600, 11, 20)], { categories: [food] })?.over).toBe(500)
  })

  it('says so when the limit is lower than what it always comes to', () => {
    const w = why([...usually([['Food', 5400, 8]]), spend('Food', 5400, 11, 8)], { categories: [cat('Food', 5000)] })
    expect(w?.rows[0]).toMatchObject({ over: 400, reason: 'Usually about ₱5,400' })
  })
})

describe('the reason', () => {
  const reason = (past: Array<[string, number, number]>, now: Transaction[]) =>
    why([...usually(past), ...now])?.rows[0]?.reason

  it('is one big day', () => {
    const past: Array<[string, number, number]> = [
      ['Shopping', 400, 3],
      ['Shopping', 500, 18],
    ]
    expect(
      reason(past, [spend('Shopping', 400, 11, 3), spend('Shopping', 3000, 11, 16), spend('Shopping', 200, 11, 16)]),
    ).toBe('₱3,200 of it on Nov 16')
  })

  it('is buying more often', () => {
    const now = Array.from({ length: 11 }, (_, i) => spend('Food', 200, 11, i + 2))
    expect(
      reason(
        [
          ['Food', 200, 3],
          ['Food', 200, 18],
        ],
        now,
      ),
    ).toBe('9 more purchases than usual')
  })

  it('is paying more each time', () => {
    const at = (amount: number): Array<[string, number, number]> => [3, 9, 15, 21, 27].map(d => ['Transpo', amount, d])
    const now = at(210).map(([c, a, d]) => spend(c, a, 11, d))
    expect(reason(at(150), now)).toBe('About ₱210 each, usually ₱150')
    expect(reason([['Rent', 10000, 5]], [spend('Rent', 12000, 11, 5)])).toBe('₱12,000 this time, usually ₱10,000')
  })

  it('is that there was none of it before', () => {
    const past: Array<[string, number, number]> = [['Food', 1000, 5]]
    const food = spend('Food', 1000, 11, 5)
    expect(reason(past, [food, spend('Travel', 9000, 11, 14)])).toBe('All of it on Nov 14')
    const trips = [2, 6, 11, 15].map(d => spend('Travel', 900, 11, d))
    expect(reason(past, [food, ...trips])).toBe('Nothing in the 3 months before')
  })

  it('takes money back off the day it came back', () => {
    const now = [spend('Shopping', 5000, 11, 16), spend('Shopping', -4000, 11, 16), spend('Shopping', 2500, 11, 20)]
    expect(reason([['Shopping', 500, 4]], now)).toBe('₱2,500 of it on Nov 20')
  })
})

describe('what goes under it', () => {
  const past = usually([['Food', 1000, 5]])

  it('says when most of it went out just after payday', () => {
    const rows = [...past, pay(10, 15), pay(10, 30), pay(11, 13), pay(11, 27)]
    const soon = why([...rows, spend('Food', 3000, 11, 14), spend('Food', 500, 11, 22)])
    expect(soon?.afterPay).toBe(true)
    expect(whyFoot(soon!)).toBe('Most of this went out within 3 days of payday.')
    expect(why([...rows, spend('Food', 3000, 11, 22)])?.afterPay).toBe(false)
  })

  it('does not when nearly every day is just after one', () => {
    const weekly = [6, 13, 20, 27].map(d => pay(11, d, 5000))
    expect(why([...past, ...weekly, spend('Food', 3000, 11, 14)])?.afterPay).toBe(false)
  })

  it('names three at most, and what the rest came to', () => {
    const w = why([
      ...past,
      spend('Food', 3000, 11, 9),
      spend('Shopping', 1500, 11, 10),
      spend('Gifts', 1000, 11, 11),
      spend('Pets', 900, 11, 12),
      spend('Fees', 50, 11, 13),
    ])
    expect(w?.rows.map(r => r.name)).toEqual(['Food', 'Shopping', 'Gifts'])
    expect(w!.rows.reduce((s, r) => s + r.over, w!.rest)).toBe(w!.over)
    expect(whyFoot(w!)).toBe('Everything else was ₱950 more than usual.')
  })
})

describe('a trip kept out of the limits', () => {
  const rows = usually([['Food', 3000, 8]])
  const trip = spend('Food', 9000, 11, 15, { tags: ['baguio'], outsideLimits: true })

  it('is not why they were broken', () => {
    const limits = { categories: [cat('Food', 3000)] }
    expect(why([...rows, spend('Food', 3000, 11, 8), trip], limits)).not.toMatchObject({ than: 'limits' })
    expect(why([...rows, spend('Food', 3500, 11, 8), trip], limits)).toMatchObject({ than: 'limits', over: 500 })
  })

  it('still makes it a dearer month than usual', () => {
    expect(why([...rows, spend('Food', 3000, 11, 8), trip])).toMatchObject({ than: 'usual', over: 9000 })
  })
})
