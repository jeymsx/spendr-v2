import { describe, expect, it } from 'vitest'

import { toSpend } from './safeWords'

const money = { safeToSpend: 9000, safePerDay: 1000, safeUntil: new Date(2026, 11, 29) }
const budget = { left: 5000, perDay: 500, until: new Date(2026, 11, 31), covers: true }

describe('toSpend', () => {
  /** The bug: Budget said 500 a day while Home said 1,000. */
  it('is the budget when it is the tighter one, and says so', () => {
    expect(toSpend(money, budget)).toMatchObject({ value: 500, unit: 'a day', from: 'budget', money: 1000 })
    expect(toSpend(money, budget).line).toMatch(/^Left in your budget until .*31/)
  })

  it('is the money when that is the tighter one', () => {
    const t = toSpend({ ...money, safePerDay: 300 }, budget)
    expect(t).toMatchObject({ value: 300, from: 'money', money: null })
    expect(t.line).toMatch(/^Until payday/)
  })

  it('says a used-up budget is used up', () => {
    const t = toSpend(money, { ...budget, left: -200, perDay: 0 })
    expect(t).toMatchObject({ value: 0, line: 'Your December budget is used up' })
  })

  it('leaves the budget out when it covers little of the spending, or there is none', () => {
    expect(toSpend(money, { ...budget, covers: false }).value).toBe(1000)
    expect(toSpend(money, null).value).toBe(1000)
  })

  it('leaves a whole amount alone: it is not a daily figure', () => {
    expect(toSpend({ ...money, safePerDay: null }, budget)).toMatchObject({ value: 9000, unit: '', from: 'money' })
  })
})
