import { describe, expect, it } from 'vitest'

import { leftToSpend } from '@/features/payday/lib/leftToSpend'

import { share, shareOut } from './answers/share'

import type { Answer } from './answer'
import type { Ledger } from './ledger'
import type { Account, Category, Goal, Recurring, Transaction } from '@/types'

/* A Friday, twelve days before the next pay. */
const NOW = new Date(2026, 11, 18, 14)
const at = (m: number, d: number) => new Date(2026, m - 1, d, 12).toISOString()

const accounts: Account[] = [
  { id: 1, name: 'GCash', type: 'ewallet', role: 'spending', balance: 20000 },
  { id: 2, name: 'Savings', type: 'savings', role: 'savings', balance: 10000 },
]
const categories: Category[] = [
  { id: 1, name: 'Food', type: 'expense', budget: 7500 },
  { id: 2, name: 'Housing', type: 'expense' },
  { id: 3, name: 'Salary', type: 'inflow' },
]
const pay = {
  id: 1,
  name: 'Salary',
  type: 'inflow',
  amount: 25000,
  category: 'Salary',
  account: 'GCash',
  frequency: 'semimonthly',
  semiDays: [15, 30],
  nextDate: '2026-12-30',
  active: true,
} as Recurring
const rent = {
  id: 2,
  name: 'Rent',
  type: 'expense',
  amount: 6000,
  category: 'Housing',
  account: 'GCash',
  frequency: 'monthly',
  dueDay: 5,
  nextDate: '2027-01-05',
  active: true,
} as Recurring
const goal = { id: 1, name: 'Emergency fund', target: 60000, accounts: ['Savings'], priority: 100 } as Goal

let id = 0
const row = (type: 'expense' | 'inflow', category: string, amount: number, date: string): Transaction => ({
  id: ++id,
  txId: `s${id}`,
  type,
  category,
  amount,
  date,
  description: category,
  account: 'GCash',
})
/** Three full months: 9,000 of food and the rent in each. */
const past = [9, 10, 11].flatMap(m => [
  row('expense', 'Food', 9000, at(m, 10)),
  row('expense', 'Housing', 6000, at(m, 5)),
  row('inflow', 'Salary', 25000, at(m, 15)),
])

function ledger(patch: Partial<Ledger> = {}): Ledger {
  const base = {
    accounts,
    categories,
    recurring: [pay, rent],
    debts: [],
    transactions: [row('expense', 'Food', 100, at(9, 1)), ...past, row('inflow', 'Salary', 25000, at(12, 15))],
    ...patch,
  }
  return {
    now: NOW,
    goals: [goal],
    wishes: [],
    trips: [],
    carryAll: false,
    left: leftToSpend({ ...base, base: 'PHP', rates: null, now: NOW }),
    ...base,
  } as Ledger
}
const facts = (a: Answer) => (a.card?.kind === 'facts' ? a.card.facts : [])

describe('sharing out money that is coming', () => {
  it('pays for the days first, and counts the rent once', () => {
    const s = shareOut(20000, ledger(), 30)
    const of = Object.fromEntries(s.shares.map(x => [x.id, x.amount]))
    expect(of.bills).toBe(5918)
    expect(of.days).toBe(8877)
    expect(s.short).toBe(0)
    expect(of.save).toBe(4100)
    expect(s.shares.reduce((sum, x) => sum + x.amount, 0)).toBe(20000)
  })

  it('runs out on the ordinary days and never on the bills', () => {
    const s = shareOut(8000, ledger(), 30)
    expect(s.shares).toEqual([
      { id: 'bills', amount: 5918 },
      { id: 'days', amount: 2082 },
    ])
    expect(s.short).toBe(6795)
  })

  it('names the goal it is for, and logs nothing', () => {
    const a = share({ do: 'share', amount: 34000 }, ledger())
    expect(facts(a).map(f => f.title)).toEqual(['Bills', 'Everyday', 'Emergency fund', 'Yours to enjoy'])
    expect(a.say).toMatch(/^\*\*₱34,000\*\* covers what you need for 15 days, with/)
    expect(a.after).toBe('This is only a plan. Nothing is logged until it lands.')
  })

  it('takes what Recurring expects when no amount is given', () => {
    const a = share({ do: 'share', amount: null }, ledger())
    expect(a.say).toMatch(/^You have \*\*₱50,000\*\* planned in the next 30 days\. That covers/)
  })

  it('says what it is short, and a day to keep to', () => {
    const a = share({ do: 'share', amount: 5000 }, ledger())
    expect(a.say).toMatch(/^\*\*₱5,000\*\* won’t cover everything\. It’s \*\*₱[\d,]+\*\* short, so keep to about/)
    expect(a.glad).toBe(false)
  })

  it('asks when there is nothing to go by', () => {
    const a = share({ do: 'share', amount: null }, ledger({ recurring: [rent], transactions: [] }))
    expect(a.card?.kind).toBe('offers')
  })

  it('does not guess at an ordinary day', () => {
    const a = share(
      { do: 'share', amount: 20000 },
      ledger({ transactions: [row('inflow', 'Salary', 25000, at(12, 15))] }),
    )
    expect(facts(a).some(f => f.id === 'days')).toBe(false)
    expect(a.after).toContain('I don’t know your everyday spending yet')
  })
})
