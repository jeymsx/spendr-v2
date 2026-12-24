import { describe, expect, it } from 'vitest'

import { leftToSpend } from './leftToSpend'
import { cardQuestion, cardSince, planCardLine, planLead, planRows, savingsHome } from './planWords'

import type { LeftInput } from './leftToSpend'
import type { PlanAnswers } from './paydayPlan'
import type { Account, Recurring, Transaction } from '@/types'

const NOW = new Date(2026, 11, 18, 12)
const wallet: Account = { id: 1, name: 'Wallet', type: 'cash', balance: 30000, currency: 'PHP' }
const nest: Account = { id: 3, name: 'Nest', type: 'savings', balance: 0, currency: 'PHP' }
const card: Account = {
  id: 2,
  syncId: 'c1',
  name: 'Card',
  type: 'credit',
  balance: 0,
  currency: 'PHP',
  cutoffDate: 12,
  dueDate: 5,
  minimumPayment: 500,
}
const salary: Recurring = {
  id: 9,
  name: 'Salary',
  type: 'inflow',
  amount: 24000,
  frequency: 'semimonthly',
  semiDays: [15, 30],
  nextDate: '2026-12-30',
  account: 'Wallet',
  active: true,
}
const at = (d: number) => new Date(2026, 11, d, 9).toISOString()
const paid: Transaction = { type: 'inflow', amount: 24000, date: at(15), account: 'Wallet', description: 'Salary' }
const charge = (amount: number, d: number): Transaction => ({ type: 'expense', amount, date: at(d), account: 'Card' })
const answers = (over: Partial<PlanAnswers> = {}): PlanAnswers => ({
  keep: 0,
  savings: 0,
  cards: {},
  lines: [],
  ...over,
})
const run = (over: Partial<LeftInput> = {}) =>
  leftToSpend({
    accounts: [wallet, card, nest],
    transactions: [paid, charge(7600, 5), charge(400, 16)],
    recurring: [salary],
    debts: [],
    base: 'PHP',
    rates: null,
    floor: 0,
    plan: null,
    now: NOW,
    ...over,
  })
const half = { c1: { choice: 'half' as const, putOff: 3800, through: '2026-12-11' } }

describe('the plan, row by row', () => {
  it('adds up: the first row less the others is the last', () => {
    const l = run({
      floor: 1000,
      trying: answers({ keep: 500, savings: 5000, cards: half, lines: [{ id: 'a', name: 'Gifts', amount: 900 }] }),
    })
    const rows = planRows(l, 'Nest', NOW)
    expect(rows.map(r => r.kind)).toEqual(['money', 'card', 'line', 'savings', 'floor', 'left'])
    const rest = rows.slice(1, -1).reduce((s, r) => s + r.amount, 0)
    expect(rows[0].amount - rest).toBeCloseTo(rows.at(-1)!.amount, 6)
    expect(rows.at(-1)!.amount).toBe(30000 - 500 - 4200 - 900 - 5000 - 1000)
  })

  it('has no card line without a card, and no bills line without a bill', () => {
    const l = run({ accounts: [wallet], transactions: [paid] })
    expect(planRows(l, null, NOW).map(r => r.kind)).toEqual(['money', 'savings', 'left'])
  })

  it('says where savings go, and what has gone', () => {
    const sub = (l: ReturnType<typeof run>) => planRows(l, 'Nest', NOW).find(r => r.kind === 'savings')?.sub
    expect(sub(run())).toBe('Nothing set aside')
    expect(sub(run({ trying: answers({ savings: 5000 }) }))).toBe('To Nest')
    const move: Transaction = { type: 'transfer', amount: 2000, date: at(16), fromAccount: 'Wallet', toAccount: 'Nest' }
    expect(sub(run({ transactions: [paid, move], trying: answers({ savings: 5000 }) }))).toBe('₱2,000 of ₱5,000 moved')
  })
})

describe('a card in the plan', () => {
  const line = (trying: PlanAnswers | null, transactions = [paid, charge(7600, 5), charge(400, 16)]) => {
    const l = run({ trying, transactions })
    return planCardLine(l.cards[0], l.answers.cards.c1?.choice)
  }

  it('says how much of the bill this salary pays, and what was bought since', () => {
    expect(line(null)).toBe('₱7,600 bill, ₱400 since')
    expect(line(answers({ cards: half }))).toBe('Half the bill, ₱400 since')
    expect(line(answers({ cards: { c1: { ...half.c1, choice: 'min', putOff: 7100 } } }))).toBe(
      'The minimum, ₱400 since',
    )
    expect(line(answers({ cards: { c1: { ...half.c1, choice: 'other', putOff: 5600 } } }))).toBe(
      '₱2,000 of it, ₱400 since',
    )
  })

  it('is only what is new once this payday’s part is paid', () => {
    expect(line(answers({ cards: { c1: { ...half.c1, putOff: 7600 } } }))).toBe('₱400 bought since the bill')
    expect(line(answers({ cards: { c1: { ...half.c1, putOff: 7600 } } }), [paid, charge(7600, 5)])).toBe(
      'Left for next payday',
    )
  })

  it('leaves the rest out when there is none', () => {
    const bill = [paid, charge(7600, 5)]
    expect(line(null, bill)).toBe('All of it, due Jan 5')
    expect(line(answers({ cards: half }), bill)).toBe('Half of the ₱7,600 bill')
  })

  it('is asked about by its bill, and when it is due', () => {
    const [c] = run().cards
    const { toPay } = c
    expect(cardSince(c)).toBe('The ₱400 bought since that bill comes off too.')
    expect(cardSince(run({ transactions: [paid, charge(7600, 5)] }).cards[0])).toBeNull()
    expect(cardQuestion(toPay!, 'PHP', NOW)).toBe('The bill is ₱7,600, due Jan 5. What comes out of this salary?')
  })
})

describe('the words around it', () => {
  it('leads with a day, or with what is wrong', () => {
    expect(planLead(run({ accounts: [wallet], transactions: [paid] }))).toBe(
      'About ₱2,500 a day, after everything below',
    )
    expect(planLead(run({ trying: answers({ savings: 40000 }) }))).toBe('More is due than you have')
    expect(planLead(run({ recurring: [], transactions: [] }))).toBe('Press the date to set your next payday')
  })

  it('names the savings account money goes to', () => {
    const other: Account = { ...nest, id: 4, name: 'Pot' }
    const to = (toAccount: string, d: number): Transaction => ({
      type: 'transfer',
      amount: 1,
      date: at(d),
      fromAccount: 'Wallet',
      toAccount,
    })
    expect(savingsHome([wallet], [])).toBeNull()
    expect(savingsHome([wallet, nest], [])).toBe('Nest')
    expect(savingsHome([nest, other], [to('Pot', 9), to('Nest', 3)])).toBe('Pot')
    expect(savingsHome([nest, other], [])).toBeNull()
  })
})
