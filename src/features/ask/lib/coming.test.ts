import { describe, expect, it } from 'vitest'

import { comingIn } from './coming'
import { followUp } from './followUp'
import { understand } from './understand'

import type { Known } from './intent'

const known = { categories: ['Food', 'Shopping', 'Salary'], accounts: ['GCash'], tags: [], now: new Date(2026, 11, 18) }
const read = (said: string) => understand(said, known as unknown as Known)

describe('money that is coming', () => {
  it.each([
    ['Let’s say that this 2026 I get a salary of 18,000, then a bonus of 16,000. How should I plan it?', 34000],
    ['If I get 18,000 salary and a 30,000 bonus, how should I split it?', 48000],
    ['What should I do with my 13th month pay of 25,000?', 25000],
    ['How should I split my 20k bonus?', 20000],
    ['How should I plan my inflows?', null],
    ['Paano ko hahatiin ang sweldo ko?', null],
    ['How do I split my bonus?', null],
    ['How do I set aside money from my salary and split it?', null],
  ])('%s', (said, amount) => {
    expect(read(said)).toEqual({ do: 'share', amount })
  })

  it('leaves out what goes out', () => {
    expect(comingIn('if i get 18,000 salary and pay 3,000 rent')).toBe(18000)
  })

  it.each([
    'Can I afford a 5,000 bag when my salary comes?',
    'Where did my salary go?',
    'Can I save more?',
    'How do I add my salary?',
    'How do I set a budget for my salary?',
    'I got my salary of 18,000',
  ])('is not “%s”', said => {
    expect(read(said)?.do).not.toBe('share')
  })

  it('takes another amount as the same question', () => {
    expect(followUp('What about 50,000?', known as never, { do: 'share', amount: 34000 })).toEqual({
      do: 'share',
      amount: 50000,
    })
  })
})
