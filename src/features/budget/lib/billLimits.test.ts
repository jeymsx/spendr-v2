import { describe, expect, it } from 'vitest'

import { billCategories } from './billLimits'
import { budgetLevel } from './budgetLevels'

const bill = (category: string, amount: number, frequency = 'monthly', over = {}) => ({
  type: 'expense',
  active: true,
  category,
  amount,
  frequency,
  ...over,
})
const RENT = { name: 'Rent', type: 'expense', budget: 12000 }
const FOOD = { name: 'Food', type: 'expense', budget: 6000 }

describe('billCategories', () => {
  it('is a limit its own bills come to, by the month', () => {
    expect([...billCategories([RENT, FOOD], [bill('Rent', 12000), bill('Food', 400)])]).toEqual(['Rent'])
    expect([...billCategories([RENT], [bill('Rent', 36000, 'quarterly')])]).toEqual(['Rent'])
  })

  it('adds up several bills in one category', () => {
    const bills = { name: 'Bills', type: 'expense', budget: 5000 }
    expect(billCategories([bills], [bill('Bills', 2200), bill('Bills', 1900)]).has('Bills')).toBe(true)
  })

  it('leaves out paused bills, pay, transfers and a category with no limit', () => {
    expect(billCategories([RENT], [bill('Rent', 12000, 'monthly', { active: false })]).size).toBe(0)
    expect(billCategories([RENT], [bill('Rent', 12000, 'monthly', { type: 'inflow' })]).size).toBe(0)
    expect(billCategories([RENT], [bill('Rent', 12000, 'monthly', { type: 'transfer' })]).size).toBe(0)
    expect(billCategories([{ ...RENT, budget: 0 }], [bill('Rent', 12000)]).size).toBe(0)
  })
})

describe('budgetLevel on a bill’s limit', () => {
  /** The bug: rent, paid in full, wore a warning from the day it was paid. */
  it('is never near, and still over once it is passed', () => {
    expect(budgetLevel(12000, 12000)).toBe('near')
    expect(budgetLevel(12000, 12000, true)).toBe('ok')
    expect(budgetLevel(12500, 12000, true)).toBe('over')
  })
})
