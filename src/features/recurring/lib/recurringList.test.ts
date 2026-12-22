import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { resetFxContext, setFxContext } from '@/shared/lib/money/fxContext'

import { groupFigure, monthlyTotal } from './recurringList'

import type { EnrichedRecurring } from './recurringList'

const bill = (over: Partial<EnrichedRecurring>) =>
  ({
    name: 'Bill',
    type: 'expense',
    amount: 100,
    frequency: 'monthly',
    account: 'GCash',
    active: true,
    ...over,
  }) as EnrichedRecurring

describe('bills in more than one currency', () => {
  beforeEach(() => {
    setFxContext({
      base: 'PHP',
      rates: { base: 'USD', rates: { USD: 1, PHP: 50 } } as unknown as Parameters<typeof setFxContext>[0]['rates'],
      accounts: [
        { name: 'GCash', currency: 'PHP' },
        { name: 'Payoneer', currency: 'USD' },
      ],
    })
  })
  afterEach(resetFxContext)

  const both = [bill({ amount: 500 }), bill({ amount: 20, account: 'Payoneer' })]

  it('adds a $20 subscription as what it costs in pesos, not as ₱20', () => {
    expect(monthlyTotal(both)).toBe(1500)
  })

  it("does the same for a group's figure", () => {
    expect(groupFigure(both)).toBe(groupFigure([bill({ amount: 1500 })]))
  })
})
