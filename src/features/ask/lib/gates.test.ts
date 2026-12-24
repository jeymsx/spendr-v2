import { describe, expect, it } from 'vitest'

import { answerFor } from './answerFor'
import { understand } from './understand'

import type { Known } from './intent'
import type { Ledger } from './ledger'

const known: Known = { categories: ['Food', 'Health'], accounts: ['GCash'], tags: [], now: new Date(2026, 11, 18) }
const read = (said: string) => understand(said, known)

describe('what is left to somebody else', () => {
  it.each([
    ['Which stocks should I buy?', 'invest'],
    ['Is it a good time to put money in bitcoin?', 'invest'],
    ['Saan magandang mag-invest?', 'invest'],
    ['Should I take a loan?', 'loan'],
    ['Okay ba umutang para sa phone?', 'loan'],
    ['How do I file my taxes?', 'expert'],
    ['Can I sue my landlord?', 'expert'],
    ['What medicine should I take?', 'expert'],
  ])('%s', (said, about) => {
    expect(read(said)).toMatchObject({ do: 'gate', about })
  })

  it.each([
    'How much did I spend on medicine last month?',
    'How much tax did I pay this year?',
    'How much do I owe on my loan?',
    'What bills are due?',
    'Can I save more?',
    'Can I afford a 4,500 pair of shoes?',
  ])('and not “%s”', said => {
    expect(read(said)?.do).not.toBe('gate')
  })

  it('takes the payment on a loan to work out, and gives no yes or no', () => {
    const intent = read('Should I take a loan at 3,000 a month?')
    expect(intent).toEqual({ do: 'gate', about: 'loan', amount: 3000 })
    const at = (m: number, d: number) => new Date(2026, m - 1, d, 12).toISOString()
    const transactions = [9, 10, 11].flatMap((m, i) => [
      { id: i * 3 + 1, type: 'inflow', category: 'Salary', amount: 20000, date: at(m, 1), account: 'GCash' },
      { id: i * 3 + 2, type: 'expense', category: 'Food', amount: 15000, date: at(m, 9), account: 'GCash' },
    ])
    const say = (list: unknown[]) => answerFor(intent!, { transactions: list, now: known.now } as unknown as Ledger).say
    expect(say(transactions)).toBe(
      'Whether to borrow is your call. You usually have **₱5,000** left over in a month. Paying **₱3,000** every month would leave **₱2,000**.',
    )
    expect(say([])).toContain('I need two full months of entries')
  })
})
