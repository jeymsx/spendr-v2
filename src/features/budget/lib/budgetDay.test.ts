import { describe, expect, it } from 'vitest'

import { budgetDay } from './budgetDay'

import type { Category, Transaction } from '@/types'

/** 22 December, so ten days are left with today. */
const NOW = new Date(2026, 11, 22, 10)
const spend = (month: number, day: number, amount: number, category: string): Transaction => ({
  type: 'expense',
  amount,
  category,
  date: new Date(2026, month - 1, day, 12).toISOString(),
})
const FOOD: Category = { name: 'Food', type: 'expense', budget: 6000 }

describe('budgetDay', () => {
  it('is what the limits have left, over the days left with today', () => {
    const b = budgetDay({ categories: [FOOD], transactions: [spend(12, 3, 1000, 'Food')], now: NOW })
    expect(b).toMatchObject({ left: 5000, perDay: 500, covers: true })
    expect(b?.until.getDate()).toBe(31)
  })

  it('leaves out what is scheduled ahead and what has no limit', () => {
    const txs = [spend(12, 3, 1000, 'Food'), spend(12, 28, 900, 'Food'), spend(12, 4, 700, 'Gifts')]
    expect(budgetDay({ categories: [FOOD], transactions: txs, now: NOW })?.left).toBe(5000)
  })

  it('is nothing a day once the limits are used up', () => {
    const b = budgetDay({ categories: [FOOD], transactions: [spend(12, 3, 6500, 'Food')], now: NOW })
    expect(b).toMatchObject({ left: -500, perDay: 0 })
  })

  it('does not speak for spending that is mostly outside a limit', () => {
    const txs = [spend(12, 3, 1000, 'Food'), spend(11, 20, 9000, 'Shopping')]
    expect(budgetDay({ categories: [FOOD], transactions: txs, now: NOW })?.covers).toBe(false)
  })

  it('is nothing with no limits set', () => {
    expect(budgetDay({ categories: [{ ...FOOD, budget: 0 }], transactions: [], now: NOW })).toBeNull()
  })
})
