import { describe, it, expect } from 'vitest'

import { settleSource } from './settleSource'

import type { Debt } from '@/types'

const row = (over: Partial<Debt>) => ({ name: 'Ana', amount: 100, amountPaid: 0, type: 'owed_to_me', ...over }) as Debt
const dinner = row({ amount: 200, sourceTxId: 'dinner', sourceCategory: 'Dining' })

describe('settleSource', () => {
  it('is the purchase and its category when that is all there is to settle', () => {
    expect(settleSource([dinner], 'owed_to_me')).toEqual({ category: 'Dining', sourceTxId: 'dinner' })
  })

  it('is nothing when any of it is not from that purchase: a loan beside a dinner is not a refund of the dinner', () => {
    expect(settleSource([dinner, row({ amount: 5000 })], 'owed_to_me')).toEqual({ category: null, sourceTxId: null })
  })

  it('keeps a category two purchases share, without naming either', () => {
    const lunch = row({ sourceTxId: 'lunch', sourceCategory: 'Dining' })
    expect(settleSource([dinner, lunch], 'owed_to_me')).toEqual({ category: 'Dining', sourceTxId: null })
  })

  it('does not count what is paid already, or what is owed the other way', () => {
    const rows = [dinner, row({ amount: 50, amountPaid: 50 }), row({ type: 'i_owe' })]
    expect(settleSource(rows, 'owed_to_me')).toEqual({ category: 'Dining', sourceTxId: 'dinner' })
  })
})
