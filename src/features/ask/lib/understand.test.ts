import { describe, expect, it } from 'vitest'

import { readAhead, readBy } from './days'
import { understand } from './understand'

import type { Intent, Known } from './intent'

/* A Thursday. */
const NOW = new Date(2026, 9, 8, 14)
const known: Known = {
  categories: ['Food', 'Transpo', 'Groceries', 'Dining Out', 'Shopping'],
  accounts: ['Cash', 'GCash', 'BPI', 'BPI Credit'],
  tags: ['baguio', 'gifts'],
  now: NOW,
}
const read = (s: string) => understand(s, known)

describe('the questions people ask most', () => {
  const cases: Array<[string, Intent]> = [
    ['What can I spend today?', { do: 'left' }],
    ['how much do i have left?', { do: 'left' }],
    ['magkano pa natitira', { do: 'left' }],
    ['can i buy 3,300 shoes?', { do: 'buy', what: 'Shoes', amount: 3300, when: 'now' }],
    ['can i still buy new running shoes for 3.3k', { do: 'buy', what: 'Running shoes', amount: 3300, when: 'now' }],
    ['can i afford a 45,000 laptop after payday?', { do: 'buy', what: 'Laptop', amount: 45000, when: 'payday' }],
    ['kaya ko ba bumili ng sapatos 2500', { do: 'buy', what: 'Sapatos', amount: 2500, when: 'now' }],
    ['can i buy a monitor?', { do: 'buy', what: 'Monitor', amount: null, when: 'now' }],
    ['Can I save ₱2,000 more?', { do: 'save', amount: 2000 }],
    ['how can i save more money', { do: 'save', amount: null }],
    ['Where did my salary go?', { do: 'where', period: 'since payday' }],
    ['saan napunta pera ko last month', { do: 'where', period: 'last month' }],
    ['why was last month so high', { do: 'where', period: 'last month' }],
    ['is my budget realistic?', { do: 'budgets' }],
    ['is 6,000 for food a reasonable limit?', { do: 'budgets' }],
    ['how are my budgets', { do: 'limits' }],
    ['set food limit to 6,000', { do: 'limit', category: 'Food', amount: 6000 }],
    ['do my categories fit what i spend?', { do: 'categories' }],
    ['how much did i spend on food last week?', { do: 'spent', about: { category: 'Food' }, period: 'last week' }],
    ['magkano nagastos ko sa jollibee', { do: 'spent', about: { words: 'jollibee' }, period: null }],
    ['how much did baguio cost', { do: 'spent', about: { tag: 'baguio' }, period: null }],
    ['total spent this year', { do: 'spent', about: {}, period: 'this year' }],
    ['what bills are due?', { do: 'bills' }],
    ['how much do i owe on my cards', { do: 'cards' }],
    ["what's my gcash balance", { do: 'balance', account: 'GCash' }],
    ['who owes me money', { do: 'debts' }],
    ['clean up my old entries', { do: 'tidy' }],
    ['how do i add a bill', { do: 'help', words: 'how do i add a bill' }],
    ['hey spendr', { do: 'hello' }],
    ['salamat!', { do: 'thanks' }],
  ]
  it.each(cases)('%s', (said, intent) => {
    expect(read(said)).toEqual(intent)
  })
})

describe('things said rather than asked', () => {
  it('takes a line with an amount as something to log', () => {
    expect(read('grab 250, tapos kape 180, gcash')).toEqual({ do: 'log', text: 'grab 250, tapos kape 180, gcash' })
    expect(read('jollibee 185')).toEqual({ do: 'log', text: 'jollibee 185' })
  })

  it('never logs what is imagined, still to come, or asked advice about', () => {
    for (const said of [
      'Let’s say that this 2026, I will get 18,000 for my salary, 5,000 from freelance and 30,000 for my bonus',
      'if i get 20,000 on friday',
      'I’m going to get 5,000 next week',
      'kung may bonus ako na 10k',
      'suppose rent goes up 2,000',
      'expecting 30,000 this month, any advice',
    ])
      expect(read(said)?.do, said).not.toBe('log')
    expect(read('got my salary, 18,000')).toMatchObject({ do: 'log' })
    expect(read('spent 200 at jollibee')).toMatchObject({ do: 'log' })
  })

  it('takes a place, days ahead and money as a trip', () => {
    expect(read('baguio this weekend, 6k')).toEqual({
      do: 'trip',
      name: 'Baguio',
      start: '2026-10-10',
      end: '2026-10-11',
      budget: 6000,
    })
    expect(read('la union trip oct 23-25 8000')).toMatchObject({
      name: 'La union',
      start: '2026-10-23',
      end: '2026-10-25',
      budget: 8000,
    })
  })

  it('takes saving for something as a goal, with its month', () => {
    expect(read('save up for a laptop 45,000 by june')).toEqual({
      do: 'goal',
      what: 'Laptop',
      amount: 45000,
      by: '2027-06-01',
    })
  })

  it('takes a wish as one', () => {
    expect(read('add headphones 4,500 to my wishlist')).toEqual({ do: 'wish', what: 'Headphones', amount: 4500 })
  })
})

describe('what it leaves alone', () => {
  it.each(['tell me a joke', 'what is inflation', 'asdf', '', '   '])('%s', said => {
    expect(read(said)).toBeNull()
  })

  it('does not take a category inside another word', () => {
    expect(read('how much did i spend on foodpanda')).toMatchObject({ about: { words: 'foodpanda' } })
  })
})

describe('days ahead', () => {
  it('is the next time a day comes round, not the last', () => {
    expect(readAhead('jan 3', NOW)).toMatchObject({ start: '2027-01-03', end: '2027-01-03' })
    expect(readAhead('dec 30 - jan 2', NOW)).toMatchObject({ start: '2026-12-30', end: '2027-01-02' })
  })

  it('counts a trip already under way', () => {
    expect(readAhead('oct 7 to 12', NOW)).toMatchObject({ start: '2026-10-07', end: '2026-10-12' })
  })

  it('starts a weekend today once it has begun', () => {
    expect(readAhead('this weekend', new Date(2026, 9, 11, 9))).toMatchObject({
      start: '2026-10-11',
      end: '2026-10-11',
    })
    expect(readAhead('next weekend', NOW)).toMatchObject({ start: '2026-10-17', end: '2026-10-18' })
  })

  it('knows a day that does not exist', () => {
    expect(readAhead('feb 30', NOW)).toBeNull()
    expect(readBy('by feb 30', NOW)).toBeNull()
  })
})
