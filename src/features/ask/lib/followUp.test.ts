import { describe, expect, it } from 'vitest'

import { followUp } from './followUp'

import type { Intent, Known } from './intent'

const known: Known = {
  categories: ['Food', 'Transpo'],
  accounts: ['GCash'],
  tags: ['baguio'],
  now: new Date(2026, 11, 18, 14),
}
const shoes: Intent = { do: 'buy', what: 'Shoes', amount: 3300, when: 'now' }
const food: Intent = { do: 'spent', about: { category: 'Food' }, period: 'this month' }

describe('what only makes sense after something else', () => {
  it('takes a bare amount as the one that was asked for', () => {
    const ask: Intent = { ...shoes, amount: null }
    for (const said of ['3,300', '₱3300', '3.3k', '3300 pesos', 'mga 3,300 lang'])
      expect(followUp(said, known, ask), said).toEqual(shoes)
    // Nothing was asked for, so it stands on its own.
    expect(followUp('3,300', known, shoes)).toBeNull()
    expect(followUp('3,300', known, null)).toBeNull()
  })

  it('waits for payday, or tries another price', () => {
    expect(followUp('What if I wait until payday?', known, shoes)).toEqual({ ...shoes, when: 'payday' })
    expect(followUp('paano kung after sweldo?', known, shoes)).toEqual({ ...shoes, when: 'payday' })
    expect(followUp('what if 2,000 lang?', known, shoes)).toEqual({ ...shoes, amount: 2000 })
  })

  it('asks the same of another month, category or tag', () => {
    expect(followUp('how about last month?', known, food)).toEqual({ ...food, period: 'last month' })
    expect(followUp('and transpo?', known, food)).toEqual({ ...food, about: { category: 'Transpo' } })
    expect(followUp('eh baguio?', known, food)).toEqual({ ...food, about: { tag: 'baguio' } })
  })

  it('fills in the days of a trip', () => {
    const trip: Intent = { do: 'trip', name: 'Baguio', start: null, end: null, budget: 6000 }
    expect(followUp('dec 26 to 28', known, trip)).toMatchObject({ start: '2026-12-26', end: '2026-12-28' })
  })

  it('leaves a new question alone', () => {
    for (const said of ['what can i spend today?', 'grab 250', 'can i save 2,000 more?'])
      expect(followUp(said, known, food), said).toBeNull()
  })
})
