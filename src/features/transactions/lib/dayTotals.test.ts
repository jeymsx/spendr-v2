import { describe, it, expect } from 'vitest'

import { dayTotalWords, totalsByDay, totalsOf } from './dayTotals'
import { foldPlans } from './installments'

import type { PlanTx } from './installments'

const at = (day: number, hour = 9) => new Date(2026, 11, day, hour).toISOString()
const tx = (type: string, amount: number, date = at(20)): PlanTx => ({ type, amount, date, account: 'BPI' }) as PlanTx

describe('totalsOf', () => {
  it('keeps what went out apart from what came in', () => {
    expect(totalsOf([tx('expense', 850), tx('expense', 150), tx('inflow', 24000)])).toEqual({
      spent: 1000,
      earned: 24000,
      net: 23000,
    })
  })

  it('counts money moved between your own accounts as neither', () => {
    expect(totalsOf([tx('transfer', 5000)])).toEqual({ spent: 0, earned: 0, net: 0 })
  })
})

describe('totalsByDay', () => {
  it('counts an installment plan once, at the whole price its row shows', () => {
    const plan = (n: number, day: number) => ({
      ...tx('expense', 1000, at(day)),
      id: n,
      installmentId: 'phone',
      description: `Phone (${n}/3)`,
    })
    const days = totalsByDay(foldPlans([plan(1, 18), plan(2, 19), plan(3, 20)] as PlanTx[]))
    expect(days.get('2026-12-18')!.spent).toBe(3000)
    expect(days.has('2026-12-19')).toBe(false)
  })

  // The payment's own row is a transfer; the interest beside it is what was spent.
  it('counts the interest in a loan payment, and not the rest of it', () => {
    const days = totalsByDay([tx('transfer', 5000), tx('expense', 300)])
    expect(days.get('2026-12-20')).toEqual({ spent: 300, earned: 0, net: -300 })
  })

  it('files a row under the day it was on here, however late', () => {
    const days = totalsByDay([
      tx('expense', 100, at(20, 0)),
      tx('expense', 50, at(20, 23)),
      tx('expense', 7, at(21, 0)),
    ])
    expect(days.get('2026-12-20')!.spent).toBe(150)
    expect(days.get('2026-12-21')!.spent).toBe(7)
  })
})

describe('dayTotalWords', () => {
  const words = (spent: number, earned: number) => dayTotalWords({ spent, earned, net: earned - spent })

  it('says what went out, what came in, or both', () => {
    expect(words(850, 0)).toEqual({ out: '−₱850.00', in: '' })
    expect(words(0, 24000)).toEqual({ out: '', in: '+₱24,000.00' })
    expect(words(850, 24000)).toEqual({ out: '−₱850.00', in: '+₱24,000.00' })
  })

  it('says nothing for a day that did neither', () => {
    expect(words(0, 0)).toEqual({ out: '', in: '' })
    expect(words(0.0000001, 0)).toEqual({ out: '', in: '' })
    expect(dayTotalWords(undefined)).toEqual({ out: '', in: '' })
  })

  it('reads a refund bigger than the spending as money in', () => {
    expect(words(-300, 0)).toEqual({ out: '', in: '+₱300.00' })
  })
})
