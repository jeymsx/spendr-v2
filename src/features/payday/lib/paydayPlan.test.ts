import { describe, expect, it } from 'vitest'

import { cardsNow } from './cardNow'
import { cardOptions, nextPlan, planCard, readPaydayPlan, withCard } from './paydayPlan'

import type { CardNow, CardToPay } from './cardNow'
import type { PaydayPlan } from './paydayPlan'
import type { Account, Transaction } from '@/types'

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
const at = (m: number, d: number) => new Date(2026, m - 1, d, 10).toISOString()
const charge = (amount: number, date: string): Transaction => ({ type: 'expense', amount, date, account: 'Card' })
const bill = (over: Partial<CardToPay> = {}): CardToPay => ({
  amount: 7600,
  minimum: 500,
  due: new Date(2027, 0, 15),
  through: '2026-12-11',
  billed: true,
  ...over,
})
const last = (over: Partial<PaydayPlan> = {}): PaydayPlan => ({
  from: '2026-12-15',
  until: '2026-12-30',
  keep: 100,
  savings: 5000,
  cards: { c1: { choice: 'half', putOff: 3800, through: '2026-12-11' } },
  lines: [{ id: 'a', name: 'Gifts', amount: 900 }],
  currency: 'PHP',
  madeAt: at(12, 15),
  ...over,
})
const now = (toPay: CardToPay | null): CardNow[] => [{ key: 'c1', account: card, owed: toPay?.amount ?? 0, toPay }]
const JAN15 = new Date(2027, 0, 15)

describe('what a card has to pay', () => {
  const read = (transactions: Transaction[]) =>
    cardsNow({
      accounts: [card],
      transactions,
      now: new Date(2026, 11, 18, 12),
      end: new Date(2026, 11, 30),
    })[0]

  it('is the closed bill, with its due date and minimum', () => {
    const c = read([charge(7600, at(12, 5)), charge(400, at(12, 14))])
    expect(c.owed).toBe(8000)
    expect(c.toPay).toMatchObject({ amount: 7600, minimum: 500, through: '2026-12-11', billed: true })
    expect(c.toPay?.due?.getDate()).toBe(5)
    expect(c.toPay?.due?.getMonth()).toBe(0)
  })

  it('is what is on it so far, before the bill closes', () => {
    expect(read([charge(400, at(12, 14))]).toPay).toMatchObject({
      amount: 400,
      minimum: 0,
      through: '2026-12-18',
      billed: false,
    })
  })

  it('is nothing on a card with nothing on it', () => {
    expect(read([]).toPay).toBeNull()
  })
})

describe('the ways to pay a card', () => {
  it('are all of it, half now, and the minimum', () => {
    expect(cardOptions(bill(), new Date(2026, 11, 30))).toEqual([
      { choice: 'all', pay: 7600, why: null },
      { choice: 'half', pay: 3800, why: null },
      { choice: 'min', pay: 500, why: null },
    ])
  })

  it('can be halved when the next payday is the due date itself', () => {
    expect(cardOptions(bill(), JAN15)[1].why).toBeNull()
  })

  it('cannot be halved when it is due before the next payday', () => {
    expect(cardOptions(bill({ due: new Date(2026, 11, 28) }), new Date(2026, 11, 30))[1].why).toBe('due-first')
  })

  it('has no minimum to offer before the bill, or without one', () => {
    expect(cardOptions(bill({ billed: false }), JAN15).map(o => o.choice)).toEqual(['all', 'half'])
    expect(cardOptions(bill({ minimum: 0 }), JAN15).map(o => o.choice)).toEqual(['all', 'half'])
  })

  it('writes down what is left for later, and nothing when it is all paid', () => {
    expect(planCard(bill(), 'half', 3800)).toEqual({ choice: 'half', putOff: 3800, through: '2026-12-11' })
    expect(planCard(bill(), 'other', 2000)).toEqual({ choice: 'other', putOff: 5600, through: '2026-12-11' })
    expect(planCard(bill(), 'all', 7600)).toBeNull()
    expect(planCard(bill(), 'other', 9000)).toBeNull()
    expect(withCard({ c1: { choice: 'half', putOff: 1, through: '2026-12-11' } }, 'c1', null)).toEqual({})
  })
})

describe('the next plan, from the last', () => {
  it('starts empty the first time', () => {
    expect(nextPlan(null, now(bill()), JAN15)).toEqual({ keep: 0, savings: 0, cards: {}, lines: [] })
  })

  it('carries savings, lines and what is kept', () => {
    expect(nextPlan(last(), [], JAN15)).toMatchObject({ keep: 100, savings: 5000, lines: last().lines, cards: {} })
  })

  it('pays the second half of the same bill, and halves a new one', () => {
    expect(nextPlan(last(), now(bill({ amount: 3800 })), JAN15).cards).toEqual({})
    expect(nextPlan(last(), now(bill({ amount: 6000, through: '2027-01-11' })), JAN15).cards).toEqual({
      c1: { choice: 'half', putOff: 3000, through: '2027-01-11' },
    })
  })

  it('pays a new bill in full when there is no time to halve it', () => {
    const soon = bill({ through: '2027-01-11', due: new Date(2027, 0, 3) })
    expect(nextPlan(last(), now(soon), JAN15).cards).toEqual({})
  })

  it('does not go on paying the minimum by itself', () => {
    const min = last({ cards: { c1: { choice: 'min', putOff: 7100, through: '2026-12-11' } } })
    expect(nextPlan(min, now(bill({ through: '2027-01-11' })), JAN15).cards).toEqual({})
  })
})

describe('a stored plan', () => {
  it('comes back as it was saved', () => {
    expect(readPaydayPlan(JSON.parse(JSON.stringify(last())))).toEqual(last())
  })

  it('is no plan when its days make no sense', () => {
    for (const v of [
      null,
      undefined,
      'x',
      [],
      {},
      { from: '2026-12-15' },
      { from: '2026-12-15', until: '2026-12-15' },
      { from: '2026-12-15', until: '2026-02-31' },
    ])
      expect(readPaydayPlan(v)).toBeNull()
  })

  it('drops the parts it cannot read and keeps the rest', () => {
    const v = readPaydayPlan({
      from: '2026-12-15',
      until: '2026-12-30',
      keep: -5,
      savings: 'lots',
      cards: {
        a: null,
        b: { choice: 'never', putOff: 1, through: '2026-12-11' },
        c: { choice: 'min', putOff: 50.555, through: '2026-12-11' },
      },
      lines: [null, { name: ' ', amount: 5 }, { name: 'Gas', amount: Infinity }, { name: ' Gifts ', amount: 20 }],
    })
    expect(v).toMatchObject({
      keep: 0,
      savings: 0,
      cards: { c: { choice: 'min', putOff: 50.56, through: '2026-12-11' } },
      lines: [{ name: 'Gifts', amount: 20 }],
      currency: 'PHP',
    })
    expect(Object.keys(v!.cards)).toEqual(['c'])
  })
})
