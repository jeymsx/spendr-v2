import { describe, it, expect, vi } from 'vitest'

import type { Transaction } from '@/types'

vi.mock('@/db/db', () => ({ default: {}, dbReady: Promise.resolve() }))
const { monthEnds } = await import('./netWorthOverTime')

/**
 * Net worth at the end of each month, worked back from today's figure - so
 * the list under the chart and the wallet on Home agree.
 */

const NOW = new Date(2026, 8, 27, 12)
const at = (m: number, d: number) => new Date(2026, m - 1, d, 10).toISOString()
const face = (t: Transaction) => t.amount
const tx = (type: string, m: number, d: number, amount: number) => ({ type, amount, date: at(m, d) })

describe('monthEnds', () => {
  const txs = [
    tx('inflow', 9, 5, 3000),
    tx('expense', 9, 10, 1000),
    tx('expense', 8, 20, 500),
    tx('inflow', 8, 3, 2000),
    tx('inflow', 7, 15, 1000),
    // Money moving between your own accounts is not money made or lost.
    { type: 'transfer', amount: 4000, date: at(8, 12) },
  ]

  it('undoes each month from today back, newest first', () => {
    expect(monthEnds({ txs, current: 10000, now: NOW, priceOf: face })).toEqual([
      { key: '2026-09', value: 10000, change: 2000 },
      { key: '2026-08', value: 8000, change: 1500 },
      { key: '2026-07', value: 6500, change: 1000 },
    ])
  })

  it('stops at the month the ledger starts', () => {
    expect(monthEnds({ txs, current: 10000, now: NOW, priceOf: face, months: 12 })).toHaveLength(3)
  })

  it('keeps a charge dated after today: this month is the figure at the top of the page', () => {
    const scheduled = [...txs, tx('expense', 10, 3, 700)]
    expect(monthEnds({ txs: scheduled, current: 9300, now: NOW, priceOf: face }).slice(0, 2)).toEqual([
      { key: '2026-09', value: 9300, change: 1300 },
      { key: '2026-08', value: 8000, change: 1500 },
    ])
  })

  it('takes an installment plan off whole, in the month it was bought', () => {
    // 3 x 500 bought in August: 500 billed in each of August and September, 500 still ahead.
    const plan = [8, 9, 10].map((m, i) => ({
      ...tx('expense', m, 6, 500),
      account: 'Card',
      description: `Desk (${i + 1}/3)`,
      installmentId: 'p1',
    }))
    // Today's figure owes all 1,500 already.
    expect(monthEnds({ txs: [...txs, ...plan], current: 8500, now: NOW, priceOf: face })).toEqual([
      { key: '2026-09', value: 8500, change: 2000 },
      { key: '2026-08', value: 6500, change: 0 },
      { key: '2026-07', value: 6500, change: 1000 },
    ])
  })

  it('a row on the 1st at midnight belongs to the month it starts', () => {
    const edge = [tx('inflow', 8, 25, 100), { type: 'inflow', amount: 50, date: new Date(2026, 8, 1).toISOString() }]
    const [sep, aug] = monthEnds({ txs: edge, current: 1000, now: NOW, priceOf: face })
    expect(sep.change).toBe(50)
    expect(aug.value).toBe(950)
  })

  it('has nothing to say about a ledger with nothing in it', () => {
    expect(monthEnds({ txs: [], current: 5000, now: NOW, priceOf: face })).toEqual([])
  })
})
