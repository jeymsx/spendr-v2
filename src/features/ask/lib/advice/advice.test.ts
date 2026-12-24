import { describe, expect, it } from 'vitest'

import { leftToSpend } from '@/features/payday/lib/leftToSpend'

import { LOOKS, wantsAdvice } from './advice'
import { factsFor } from './facts'
import { madeUp, numbersIn, readAdvice } from './reply'

import type { Ledger } from '../ledger'
import type { Look } from './advice'
import type { Account, Category, Debt, Goal, Recurring, Transaction } from '@/types'

/* A Friday, twelve days before the next pay. */
const NOW = new Date(2026, 11, 18, 14)
const at = (m: number, d: number) => new Date(2026, m - 1, d, 12).toISOString()

const accounts: Account[] = [
  { id: 1, name: 'Tita Baby GCash', type: 'ewallet', role: 'spending', balance: 20123 },
  { id: 2, name: 'Secret stash', type: 'savings', role: 'savings', balance: 10777 },
  { id: 3, name: 'Kuya Card', type: 'credit', role: 'credit', balance: -9000, creditLimit: 50000 } as Account,
]
const categories: Category[] = [
  { id: 1, name: 'Food', type: 'expense', budget: 7500 },
  { id: 2, name: 'Shopping', type: 'expense', budget: 6000 },
  { id: 3, name: 'Salary', type: 'inflow' },
]
const recurring = [
  {
    id: 1,
    name: 'Salary',
    type: 'inflow',
    amount: 25000,
    category: 'Salary',
    account: 'Tita Baby GCash',
    frequency: 'semimonthly',
    semiDays: [15, 30],
    nextDate: '2026-12-30',
    active: true,
  },
  {
    id: 2,
    name: 'Condo ni Tito',
    type: 'expense',
    amount: 6000,
    category: 'Food',
    account: 'Tita Baby GCash',
    frequency: 'monthly',
    dueDay: 28,
    nextDate: '2026-12-28',
    active: true,
  },
] as Recurring[]
const goals = [{ id: 1, name: 'Ring for Ana', target: 60000, accounts: ['Secret stash'], priority: 100 }] as Goal[]
const debts = [
  { id: 1, name: 'Utang ni Pedro', contact: 'Pedro', type: 'owed_to_me', amount: 1500 },
] as unknown as Debt[]

let id = 0
const row = (category: string, amount: number, date: string, description: string): Transaction => ({
  id: ++id,
  txId: `a${id}`,
  type: category === 'Salary' ? 'inflow' : 'expense',
  category,
  amount,
  date,
  description,
  account: 'Tita Baby GCash',
})
const transactions = [
  row('Food', 100, at(9, 1), 'Mang Inasal'),
  ...[9, 10, 11].flatMap((m, i) => [
    row('Food', 9000, at(m, 10), 'Jollibee Ayala'),
    row('Shopping', [2000, 6000, 7000][i], at(m, 12), 'Secret gift'),
    row('Salary', 25000, at(m, 15), 'Payroll Corp'),
  ]),
  row('Salary', 25000, at(12, 15), 'Payroll Corp'),
  row('Shopping', 1234, at(12, 16), 'Uniqlo'),
  { ...row('Shopping', 8111, at(12, 17), 'Headset'), account: 'Kuya Card' },
]
const ledger = {
  now: NOW,
  accounts,
  categories,
  recurring,
  transactions,
  goals,
  debts,
  wishes: [],
  trips: [],
  carryAll: false,
  left: leftToSpend({ accounts, transactions, recurring, debts, base: 'PHP', rates: null, now: NOW }),
} as unknown as Ledger
const all = (said = 'what should I do?') => factsFor(LOOKS, said, ledger)
const sent = (said?: string) => JSON.stringify(all(said).map(({ id: key, what, value }) => ({ key, what, value })))

describe('what is sent for advice', () => {
  it('is totals: no entry, no account, no bill and no goal by name', () => {
    const out = sent()
    for (const name of [...accounts, ...goals, recurring[1]].map(x => x.name)) expect(out).not.toContain(name)
    for (const t of transactions) expect(out).not.toContain(t.description!)
    for (const secret of ['Pedro', '20,123', '10,777', '20123']) expect(out).not.toContain(secret)
    expect(out).toContain('goal 1')
  })

  it('is only what was asked for', () => {
    const ids = (look: Look[]) => factsFor(look, 'why?', ledger).map(f => f.id.split(':')[0])
    expect(new Set(ids(['cards']))).toEqual(
      new Set(['cards', 'clear', ...ids(['cards']).filter(x => x === 'card-due')]),
    )
    expect(ids(['goals'])).toEqual(['goal'])
    expect(ids(['debts'])).toEqual(['owed-you'])
  })

  it('tries out an amount in the question, so nobody else has to do the sum', () => {
    const facts = factsFor(['income'], 'what if rent goes up by 2,000?', ledger)
    const spare = facts.find(f => f.id === 'spare')!
    const after = facts.find(f => f.id === 'monthly:1')!
    expect(numbersIn(spare.value)[0] - numbersIn(after.value)[0]).toBe(2000)
  })

  it('says what is spent, what is a limit, and that a month already past it cannot be cut', () => {
    const of = (name: string) => all().find(f => f.id === `category:${name}`)!.value
    expect(of('Shopping')).toContain('₱9,345 spent so far this month')
    expect(of('Shopping')).toContain('limit ₱6,000')
    expect(of('Shopping')).toContain('could go down to ₱5,000 a month from next month, ₱')
    const [usual, , , to, less] = numbersIn(of('Shopping'))
    expect(usual - to).toBe(less)
    expect(of('Food')).toContain('₱0 spent so far this month, limit ₱7,500')
    const none = { ...ledger, categories: categories.map(c => ({ ...c, budget: undefined })) } as unknown as Ledger
    expect(factsFor(['limits'], 'why?', none).find(f => f.id === 'category:Shopping')!.value).toContain('no limit set')
  })

  it('is short enough to be taken, however large the amounts', () => {
    const rich = {
      ...ledger,
      transactions: transactions.map(t => ({ ...t, amount: t.amount * 98765 })),
      categories: categories.map(c => ({ ...c, budget: 123456789 })),
    } as unknown as Ledger
    for (const f of factsFor(LOOKS, 'can i spend 98,765,432?', rich)) {
      expect(f.what.length).toBeLessThanOrEqual(200)
      expect(f.value.length).toBeLessThanOrEqual(200)
    }
  })
})

describe('what nobody gave it', () => {
  const given =
    'goal 2 ₱15,500 to go ; How long the cards take to clear 3 months ; What that is a day, for 12 days ₱520 ; ₱8,300 over'
  it.each([
    ['Pay it and you cut the 3-month payoff time to about two months.', ['2 month']],
    ['You could be done in 2 months.', ['2 month']],
    ['Mababayaran mo ito sa loob ng dalawang buwan.', ['2 month']],
    ['Give it a couple of weeks.', ['2 week']],
    ['That saves you two thousand pesos.', ['2 thousand']],
    ['With the remaining ₱4,050 you can start goal 2.', ['4050']],
  ])('is found: %s', (say, found) => expect(madeUp(say, given)).toEqual(found))

  it.each([
    'It takes 3 months, so put the ₱8,300 on goal 2.',
    'The 3‑month timeline holds, and three months is not long.',
    'You have 12 days left. Take it one day at a time, in two steps.',
    'Put ₱8,300 monthly on it. That is 8,300 pesos sa isang buwan.',
    'Magtabi ng ₱520 araw-araw.',
  ])('is not found: %s', say => expect(madeUp(say, given)).toEqual([]))

  it('is not a length of time they named themselves', () => {
    expect(madeUp('In 2 months you can start.', 'what if i wait two months?')).toEqual([])
    expect(madeUp('In two months you can start.', 'what if i wait two months?')).toEqual([])
    expect(madeUp('In two months you can start.', 'what if i wait 2 months?')).toEqual([])
  })
})

describe('what comes back', () => {
  const facts = all('should I get a laptop for 45,000?')
  const spare = facts.find(f => f.id === 'spare')!.value.split(' ')[0]
  const read = (reply: unknown, said = 'should I get a laptop for 45,000?') => readAdvice(reply, said, facts, ledger)

  it('is shown with the totals it leans on', () => {
    const { answer, told } = read({
      say: `Not yet. You usually have ${spare} left over, so save for goal 1 first.`,
      used: ['spare'],
    })
    expect(answer.say).toBe(`Not yet. You usually have **${spare}** left over, so save for Ring for Ana first.`)
    expect(answer.card).toMatchObject({ kind: 'facts', facts: [{ id: 'spare' }] })
    // The goal's name stays here, in what may be sent back with the next question.
    expect(told).toContain('goal 1')
    expect(told).not.toContain('Ana')
  })

  it.each([
    ['a number nobody gave it', 'Put away ₱4,321 a month.'],
    ['a sum of its own', 'That is 87% of your pay.'],
    ['a length of time of its own, in words', 'You will be done in about eleven months.'],
    ['a link', 'See https://example.com for more.'],
    ['nothing', ''],
  ])('is not shown with %s', (_, say) => {
    const { answer, told } = read({ say, used: ['spare'], do: [{ do: 'goal', name: 'laptop' }] })
    expect(answer.say).toBe('I’m not sure enough to say it in words, so here are your numbers for it.')
    expect(answer.card).toMatchObject({ kind: 'facts', facts: [{ id: 'spare' }], offers: [] })
    expect(told).toBeNull()
  })

  it('offers only what it can stand behind, with figures of its own', () => {
    const offers = (list: unknown[]) => {
      const { answer } = read({ say: 'Wait a little.', used: [], do: list })
      return answer.card?.kind === 'facts' ? (answer.card.offers ?? []).map(o => o.action) : []
    }
    expect(offers([{ do: 'goal', name: 'laptop', amount: 1 }])).toEqual([
      { do: 'goal', name: 'Laptop', target: 45000, by: null },
    ])
    expect(offers([{ do: 'goal', name: 'yacht' }])).toEqual([])
    expect(offers([{ do: 'limit', category: 'Shopping', amount: 1 }])).toEqual([
      { do: 'limits', limits: [{ category: 'Shopping', to: 5000 }] },
    ])
    expect(offers([{ do: 'limit', category: 'Food' }, { do: 'delete everything' }])).toEqual([])
  })

  it('may repeat what was just said, so "Why?" has an answer', () => {
    const say = 'Rent of ₱9,111 leaves you ₱777 short.'
    const before = [{ asked: 'should i move out for 9,111 a month?', told: 'Not yet. You would be ₱777 short.' }]
    expect(readAdvice({ say, used: [] }, 'why?', facts, ledger, before).told).toBe(say)
    expect(readAdvice({ say, used: [] }, 'why?', facts, ledger).told).toBeNull()
  })

  it('says so when it is not about their money', () => {
    expect(read({ off: true, say: '' }).answer.say).toBe('I can only help with your money and with Spendr.')
  })

  it('stands up to anything', () => {
    for (const odd of [null, 'hi', [], { say: 5, used: 'x', do: 'y' }]) expect(read(odd).told).toBeNull()
  })
})

it('knows a question that wants advice', () => {
  for (const q of ['how do i pay off my card sooner', 'should i move out', 'any tips', 'ano dapat kong unahin'])
    expect(wantsAdvice(q)).toBe(true)
  for (const q of ['blue', 'who is the president', 'lunch']) expect(wantsAdvice(q)).toBe(false)
})
