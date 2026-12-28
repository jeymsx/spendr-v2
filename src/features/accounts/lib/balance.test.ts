import { describe, it, expect } from 'vitest'

import { ledgerMoves, moveOn, openingOf, settleAccount } from './balance'
import { getCreditStatus } from './creditCycle'
import { farOverLimit } from './creditLimit'

import type { Account, Transaction } from '@/types'

/**
 * What a card owes, worked out in one place, and every way it can move.
 * All figures here are made up.
 */
const CARD = 'Test Card'
const card = (over: Partial<Account> = {}): Account => ({
  name: CARD,
  type: 'credit',
  currency: 'PHP',
  creditLimit: 1000,
  cutoffDate: 15,
  ...over,
})
let n = 0
const row = (over: Partial<Transaction>): Transaction => ({
  id: ++n,
  type: 'expense',
  amount: 0,
  date: '2026-06-10T04:00:00.000Z',
  description: '',
  ...over,
})
const charge = (amount: number, over: Partial<Transaction> = {}) => row({ account: CARD, amount, ...over })
const payment = (amount: number, over: Partial<Transaction> = {}) =>
  row({ type: 'transfer', fromAccount: 'Bank', toAccount: CARD, amount, ...over })
const refund = (amount: number) => row({ type: 'inflow', account: CARD, amount })
const advance = (amount: number) => row({ type: 'transfer', fromAccount: CARD, toAccount: 'Bank', amount })

const balanceOf = (txs: Transaction[], over: Partial<Account> = {}) =>
  settleAccount(card(over), ledgerMoves(txs).get(CARD) ?? 0).balance

describe('a card, from its rows', () => {
  it('owes more for a charge, and less for a payment', () => {
    expect(balanceOf([charge(300)])).toBe(-300)
    expect(balanceOf([charge(300), payment(120)])).toBe(-180)
  })

  it('owes less for a refund, and more for money taken out of it', () => {
    expect(balanceOf([charge(300), refund(50)])).toBe(-250)
    expect(balanceOf([charge(300), advance(200)])).toBe(-500)
  })

  it('counts what reached the card when the payment came from another currency', () => {
    expect(balanceOf([charge(600), payment(10, { toAmount: 580, toCurrency: 'PHP' })])).toBe(-20)
  })

  it('goes above zero when it is paid over', () => {
    expect(balanceOf([charge(100), payment(150)])).toBe(50)
  })

  it('follows a payment that is changed, then deleted', () => {
    const c = charge(300)
    expect(balanceOf([c, payment(100)])).toBe(-200)
    expect(balanceOf([c, payment(250)])).toBe(-50)
    expect(balanceOf([c])).toBe(-300)
  })

  it('takes a row off by exactly what it put on', () => {
    for (const tx of [charge(30), payment(40), refund(50), advance(60)]) {
      const before = balanceOf([charge(500)])
      expect(balanceOf([charge(500), tx]) - moveOn(tx, CARD)).toBe(before)
    }
  })

  it('is the figure the card page works out by statement, whatever is on it', () => {
    const txs = [
      charge(400, { date: '2026-03-02T04:00:00.000Z' }),
      payment(150, { date: '2026-04-20T04:00:00.000Z' }),
      charge(75.35, { date: '2026-05-20T04:00:00.000Z' }),
      charge(120, { date: '2026-09-20T04:00:00.000Z' }), // an installment still to come
      refund(20),
      advance(60),
      payment(10, { toAmount: 90 }),
    ]
    const status = getCreditStatus(card(), txs, new Date('2026-06-20T04:00:00.000Z'))
    expect(balanceOf(txs)).toBeCloseTo(-status.signedBalance, 2)
  })
})

describe('the opening of a card', () => {
  it('is nothing, whatever its row says', () => {
    expect(openingOf(card({ opening: -2000 }))).toBe(0)
    expect(openingOf(card())).toBe(0)
  })

  /* How it went wrong. Payments took a card further down until 2026-09-13,
     and its opening was then worked out from that balance: twice the
     payments, owed. */
  it('puts right a card whose payments were once counted backwards', () => {
    const txs = [charge(900), payment(500), payment(300)]
    const wrongBalance = -900 - 500 - 300
    const wrongOpening = wrongBalance - (ledgerMoves(txs).get(CARD) ?? 0)
    expect(wrongOpening).toBe(-2 * 800)
    expect(balanceOf(txs, { balance: wrongBalance, opening: wrongOpening })).toBe(-100)
    // And a copy from before openings, which has only the balance.
    expect(balanceOf(txs, { balance: wrongBalance })).toBe(-100)
  })

  it('leaves every other account its own', () => {
    const bank = { type: 'bank', currency: 'PHP' }
    expect(settleAccount({ ...bank, opening: 700 }, -200)).toEqual({ opening: 700, balance: 500, openingIsNew: false })
    expect(settleAccount({ ...bank, balance: 500 }, -200)).toEqual({ opening: 700, balance: 500, openingIsNew: true })
    expect(settleAccount({ type: 'loan', opening: -5000 }, 1000).balance).toBe(-4000)
  })
})

describe('farOverLimit', () => {
  it('speaks up only well past the limit', () => {
    expect(farOverLimit(card(), 1000)).toBe(0)
    expect(farOverLimit(card(), 1200)).toBe(0)
    expect(farOverLimit(card(), 1500)).toBe(500)
  })

  it('says nothing for a card with no limit, or anything that is not a card', () => {
    expect(farOverLimit(card({ creditLimit: 0 }), 9000)).toBe(0)
    expect(farOverLimit(card({ creditLimit: null }), 9000)).toBe(0)
    expect(farOverLimit(card({ type: 'bank' }), 9000)).toBe(0)
  })
})
