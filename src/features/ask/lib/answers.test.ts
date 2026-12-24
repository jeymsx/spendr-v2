import { describe, expect, it } from 'vitest'

import { leftToSpend } from '@/features/payday/lib/leftToSpend'

import { answerFor, filledWith } from './answerFor'
import { followUp } from './followUp'
import { fullMonths, niceLimit, rangeOf, usualFor, usualMonths } from './ledger'
import { understand } from './understand'

import type { Answer, Card } from './answer'
import type { Intent } from './intent'
import type { Ledger } from './ledger'
import type { Account, Category, Recurring, Transaction } from '@/types'

/* A Friday, twelve days before the next pay. */
const NOW = new Date(2026, 11, 18, 14)
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString()

const accounts: Account[] = [
  { id: 1, name: 'GCash', type: 'ewallet', role: 'spending', balance: 20000 },
  { id: 2, name: 'Savings', type: 'savings', role: 'savings', balance: 50000 },
]
const categories: Category[] = [
  { id: 1, name: 'Food', type: 'expense', budget: 7500 },
  { id: 2, name: 'Groceries', type: 'expense', budget: 5000 },
  { id: 3, name: 'Shopping', type: 'expense', budget: 3000 },
  { id: 4, name: 'Others', type: 'expense' },
  { id: 5, name: 'Salary', type: 'inflow' },
]
const recurring: Recurring[] = [
  {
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
  },
]

let id = 0
const spend = (category: string, amount: number, date: string, description = category): Transaction => ({
  id: ++id,
  txId: `t${id}`,
  type: 'expense',
  category,
  amount,
  date,
  description,
  account: 'GCash',
})

/** Four full months the same shape: Food 4,900 to 5,200, Groceries 6,000, Shopping 2,000 to 6,000. */
const past = [8, 9, 10, 11].flatMap((m, i) => [
  spend('Food', 4900 + i * 100, at(2026, m, 10)),
  spend('Groceries', 6000, at(2026, m, 12)),
  spend('Shopping', [2000, 6000, 5000, 6000][i], at(2026, m, 20)),
  { ...spend('Salary', 25000, at(2026, m, 15)), type: 'inflow' as const },
])
const december = [
  { ...spend('Salary', 25000, at(2026, 12, 15)), type: 'inflow' as const },
  spend('Food', 3000, at(2026, 12, 16), 'Jollibee'),
  spend('Food', 1200, at(2026, 12, 17), 'Dinner'),
  spend('Shopping', 3500, at(2026, 12, 17), 'Uniqlo'),
]

function ledger(patch: Partial<Ledger> = {}): Ledger {
  const transactions = patch.transactions ?? [spend('Food', 100, at(2026, 8, 1)), ...past, ...december]
  const base = { accounts, categories, recurring, debts: [], ...patch, transactions }
  return {
    now: NOW,
    goals: [],
    wishes: [],
    trips: [],
    carryAll: false,
    left: leftToSpend({
      accounts: base.accounts,
      transactions,
      recurring: base.recurring,
      debts: base.debts,
      base: 'PHP',
      rates: null,
      now: NOW,
    } as Parameters<typeof leftToSpend>[0]),
    ...base,
  }
}
const ask = (intent: Intent, l = ledger()): Answer => answerFor(intent, l)
const card = <K extends Card['kind']>(a: Answer, kind: K) => {
  if (a.card?.kind !== kind) throw new Error(`a ${a.card?.kind} card, not ${kind}: ${a.say}`)
  return a.card as Extract<Card, { kind: K }>
}

describe('what is left', () => {
  it('gives the figure Home gives', () => {
    const l = ledger()
    expect(l.left!.left).toBe(20000)
    expect(ask({ do: 'left' }, l).say).toBe(
      'About **₱1,666** today. You have **₱20,000** left until Dec 30, after bills and cards.',
    )
  })

  it('has nothing to say without an account to spend from', () => {
    const a = ask({ do: 'left' }, ledger({ accounts: [] }))
    expect(card(a, 'offers').offers[0].action).toEqual({ do: 'open', to: '/accounts/new' })
  })
})

describe('when the account you live on counts as savings', () => {
  const payroll: Account = { id: 9, name: 'Payroll', type: 'bank', role: 'savings', balance: 40000 }
  const paidInto = [...past, ...december].map(t => (t.type === 'inflow' ? { ...t, account: 'Payroll' } : t))
  const living = (cash: number) =>
    ledger({ accounts: [{ ...accounts[0], balance: cash }, payroll], transactions: paidInto })
  const shoes = (amount: number): Intent => ({ do: 'buy', what: 'Shoes', amount, when: 'now' })

  it('offers to count it, and never says it is all spoken for', () => {
    for (const intent of [{ do: 'left' } as Intent, shoes(4500)]) {
      const a = ask(intent, living(0))
      expect(a.say).toBe('I can’t tell yet. Payroll counts as savings, so it’s not in what you have left.')
      expect(card(a, 'offers').offers.map(o => o.action)).toEqual([{ do: 'count', id: 9, name: 'Payroll' }])
    }
  })

  it('still says yes to what the rest covers', () => {
    expect(ask(shoes(2000), living(20000)).say).toMatch(/^Yes/)
    expect(ask(shoes(23500), living(20000)).say).toMatch(/^I can’t tell yet/)
  })
})

describe('buying something', () => {
  const buy = (amount: number | null, when: 'now' | 'payday' = 'now') => ask({ do: 'buy', what: 'Shoes', amount, when })

  it('says what it leaves, and a day', () => {
    const a = buy(2000)
    expect(a.say).toBe('Yes, and it leaves **₱18,000** until Dec 30. That’s **₱1,500** a day, down from ₱1,666.')
    expect(card(a, 'offers').offers.map(o => o.id)).toEqual(['wish', 'log'])
  })

  it('says no to more than there is, and by how much', () => {
    const a = buy(23500)
    expect(a.say).toBe('Not before Dec 30. You have **₱20,000** left, so it’s **₱3,500** too much.')
    // It is not offered to be logged.
    expect(card(a, 'offers').offers.map(o => o.id)).toEqual(['wish', 'goal'])
  })

  it('warns when the days after it would be thin', () => {
    expect(buy(18500).say).toMatch(/^You can, but it would be tight\./)
  })

  it('asks for a price it was not given, and takes the next figure as one', () => {
    expect(buy(null).say).toBe('How much are the shoes?')
    expect(filledWith({ do: 'buy', what: 'Shoes', amount: null, when: 'now' }, 3300)).toMatchObject({ amount: 3300 })
    expect(filledWith({ do: 'buy', what: 'Shoes', amount: 5, when: 'now' }, 3300)).toBeNull()
  })

  it('can wait for payday, without guessing what that will hold', () => {
    const a = buy(3300, 'payday')
    expect(a.say).not.toMatch(/25,000/)
    expect(card(a, 'offers').offers[0].action).toMatchObject({ do: 'wish', days: 12 })
  })
})

describe('where it went', () => {
  it('compares this month with the same days of the ones before', () => {
    const a = ask({ do: 'where', period: 'this month' })
    // By the 18th, the months before had Food and Groceries but not yet Shopping.
    expect(a.say).toBe('**₱7,700** this month. That’s **₱3,350** less than usual by now, and Food took the most.')
    expect(card(a, 'facts').facts.map(f => [f.title, f.value])).toEqual([
      ['Food', '₱4,200'],
      ['Shopping', '₱3,500'],
    ])
  })

  it('leaves last month out of what it is compared with', () => {
    expect(ask({ do: 'where', period: 'last month' }).say).toBe(
      '**₱17,200** last month. Most of it went to Shopping and Groceries.',
    )
  })

  it('counts from the day pay came in', () => {
    expect(rangeOf('since payday', ledger())).toMatchObject({ from: '2026-12-15', words: 'since Dec 15' })
  })

  it('adds up one shop, one category and one tag', () => {
    expect(ask({ do: 'spent', about: { words: 'jollibee' }, period: null }).say).toBe(
      '**₱3,000** on “jollibee” this month, over 1 entry.',
    )
    expect(ask({ do: 'spent', about: { category: 'Food' }, period: null }).say).toBe(
      '**₱4,200** on Food this month, over 2 entries.',
    )
    const tagged = ledger({ transactions: [{ ...spend('Food', 900, at(2026, 3, 1)), tags: ['baguio'] }, ...december] })
    expect(ask({ do: 'spent', about: { tag: 'baguio' }, period: null }, tagged).say).toBe(
      '**₱900** on #baguio, over 1 entry.',
    )
  })
})

describe('limits', () => {
  it('finds the one that is too low, the one with room, and the one to cut back', () => {
    const a = ask({ do: 'budgets' })
    expect(card(a, 'changes').changes).toEqual([
      { category: 'Groceries', note: 'Usually ₱6,000', from: 5000, to: 6000 },
      { category: 'Food', note: 'Usually ₱5,050', from: 7500, to: 5500 },
    ])
    expect(a.say).toBe(
      'Mostly. Groceries is set too low, and one other has room to spare. Your total would go from ₱15,500 to **₱14,500**.',
    )
    expect(a.after).toBe(
      'I’d keep Shopping at **₱3,000**. You usually spend **₱5,500**, so that’s the one to cut back.',
    )
  })

  it('says so when the limits come to more than what comes in', () => {
    const rich = categories.map(c => (c.name === 'Food' ? { ...c, budget: 30000 } : c))
    expect(ask({ do: 'budgets' }, ledger({ categories: rich })).say).toMatch(
      /^Not quite\. Your limits add up to \*\*₱38,000\*\* a month, and about \*\*₱25,000\*\* usually comes in\./,
    )
  })

  it('will not guess from one month', () => {
    const a = ask({ do: 'budgets' }, ledger({ transactions: december }))
    expect(a.card).toBeUndefined()
    expect(a.say).toMatch(/^Not yet\./)
  })

  it('finds what to save only in what is a choice', () => {
    const a = ask({ do: 'save', amount: 1000 })
    const { changes } = card(a, 'changes')
    expect(changes.map(c => c.category)).toEqual(['Shopping'])
    expect(changes[0]).toMatchObject({ from: 3000, to: 4500 })
    expect(a.say).toMatch(/^Yes, with one change\./)
  })

  it('says when it is only part of what was asked', () => {
    expect(ask({ do: 'save', amount: 9000 }).say).toMatch(/^Some of it\./)
  })

  it('sets one that was named', () => {
    const a = ask({ do: 'limit', category: 'Food', amount: 6000 })
    expect(card(a, 'changes').changes).toEqual([{ category: 'Food', note: 'Was ₱7,500', from: 7500, to: 6000 }])
  })

  it('is round, and never under what it was made from', () => {
    expect([430, 1210, 5050, 21400].map(niceLimit)).toEqual([450, 1300, 5500, 22000])
    expect(niceLimit(6000)).toBe(6000)
  })
})

describe('plans', () => {
  const baguio: Intent = { do: 'trip', name: 'Baguio', start: '2026-12-19', end: '2026-12-20', budget: 6000 }

  it('takes a trip before payday out of what is left', () => {
    const a = ask(baguio)
    expect(a.say).toBe(
      'Baguio, Dec 19 to 20, with **₱6,000**. That leaves **₱14,000** for everything else until Dec 30.',
    )
    expect(card(a, 'offers').offers[0].action).toEqual({
      do: 'trip',
      tag: 'baguio',
      start: '2026-12-19',
      end: '2026-12-20',
      budget: 6000,
    })
  })

  it('does not make the same one twice', () => {
    const l = ledger({ trips: [{ tag: 'baguio', start: '2026-12-19', end: '2026-12-20', budget: 5000 } as never] })
    expect(ask(baguio, l).say).toBe('You already have #baguio for Dec 19 to 20.')
  })

  it('works out what a goal needs a month', () => {
    expect(ask({ do: 'goal', what: 'Laptop', amount: 45000, by: '2027-06-01' }).say).toBe(
      '**₱45,000** by June 2027 is about **₱9,000** a month.',
    )
  })
})

describe('what a month usually is', () => {
  it('counts whole months only', () => {
    expect(fullMonths([spend('Food', 1, at(2026, 9, 14))], NOW)).toEqual(['2026-11', '2026-10'])
    expect(fullMonths([spend('Food', 1, at(2026, 9, 2))], NOW)).toEqual(['2026-11', '2026-10', '2026-09'])
    expect(fullMonths([], NOW)).toEqual([])
  })

  it('leaves out a trip, which has money of its own', () => {
    const away = { ...spend('Food', 9000, at(2026, 11, 5)), tags: ['baguio'], outsideLimits: true }
    const l = ledger({ transactions: [spend('Food', 100, at(2026, 8, 1)), ...past, away] })
    expect(usualFor(usualMonths(l), 'Food')).toBe(5050)
  })
})

describe('everything else', () => {
  it('points at Help for how to do something', () => {
    expect(card(ask({ do: 'help', words: 'how do i add a bill' }), 'facts').facts[0].to).toMatch(/^\/help\//)
  })

  it('says what it can do when it cannot answer', () => {
    expect(ask({ do: 'lost' }).next?.length).toBeGreaterThan(0)
  })

  it('can read every question it suggests', () => {
    const known = { categories: categories.map(c => c.name), accounts: ['GCash'], tags: [], now: NOW }
    const empty = ledger({ transactions: december.slice(0, 1), categories: categories.map(c => ({ ...c, budget: 0 })) })
    const asked: Intent[] = [
      { do: 'left' },
      { do: 'hello' },
      { do: 'lost' },
      { do: 'limits' },
      { do: 'budgets' },
      { do: 'save', amount: null },
      { do: 'where', period: 'this month' },
      { do: 'spent', about: { category: 'Groceries' }, period: null },
      { do: 'buy', what: 'Shoes', amount: 18500, when: 'now' },
      { do: 'buy', what: 'Shoes', amount: 90000, when: 'now' },
      { do: 'goal', what: 'Laptop', amount: 45000, by: '2027-06-01' },
    ]
    const seen = new Set<string>()
    for (const l of [ledger(), empty])
      for (const intent of asked)
        for (const q of ask(intent, l).next ?? []) {
          seen.add(q)
          const read = followUp(q, known, intent) ?? understand(q, known)
          expect(read, q).not.toBeNull()
          expect(read!.do, q).not.toBe('log')
        }
    expect(seen.size).toBeGreaterThan(8)
  })

  it('sends tidying to a page the app has', () => {
    expect(card(ask({ do: 'tidy' }), 'offers').offers[0].action).toEqual({ do: 'open', to: '/transactions' })
  })

  it('never says an em dash, and never a raw number', () => {
    const all: Intent[] = [
      { do: 'left' },
      { do: 'limits' },
      { do: 'categories' },
      { do: 'bills' },
      { do: 'cards' },
      { do: 'debts' },
      { do: 'balance', account: 'GCash' },
      { do: 'balance', account: null },
      { do: 'where', period: 'today' },
      { do: 'tidy' },
    ]
    for (const intent of all) {
      const text = JSON.stringify(ask(intent))
      expect(text).not.toMatch(/—|NaN|undefined|null,"note"/)
    }
  })
})
