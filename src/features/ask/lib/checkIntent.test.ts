import { describe, expect, it } from 'vitest'

import { checkIntent } from './checkIntent'

import type { Known } from './intent'

const KNOWN: Known = {
  categories: ['Food', 'Transpo'],
  accounts: ['Cash', 'GCash'],
  tags: ['baguio'],
  now: new Date(2026, 11, 24),
}
const read = (sent: unknown, said: string) => checkIntent(sent, said, KNOWN)

describe('checkIntent', () => {
  it('takes a question it can answer', () => {
    expect(read({ do: 'left' }, 'magkano pa pwede kong gastusin')).toEqual({ do: 'left' })
    expect(read({ do: 'buy', what: 'ps5', amount: 28000 }, 'kaya ko na ba ang ps5 na 28,000')).toEqual({
      do: 'buy',
      what: 'ps5',
      amount: 28000,
      when: 'now',
    })
  })
  it('drops an amount that was never said', () => {
    expect(read({ do: 'buy', what: 'ps5', amount: 30000 }, 'kaya ko na ba ang ps5')).toMatchObject({ amount: null })
  })
  it('drops a name that is not theirs', () => {
    expect(read({ do: 'spent', category: 'Yachts', period: 'last month' }, 'yachts last month?')).toEqual({
      do: 'spent',
      about: {},
      period: 'last month',
    })
    expect(read({ do: 'balance', account: 'Swiss bank' }, 'swiss bank?')).toEqual({ do: 'balance', account: null })
  })
  it('gives up on what it does not know, or cannot use', () => {
    expect(read({ do: 'transfer everything' }, 'hi')).toBeNull()
    expect(read(null, 'hi')).toBeNull()
    expect(read({ do: 'log' }, 'I went to the mall')).toBeNull()
    expect(read({ do: 'log' }, 'if I get 20,000 on friday')).toBeNull()
    expect(read({ do: 'trip', what: '' }, 'plan a trip')).toBeNull()
  })
})
