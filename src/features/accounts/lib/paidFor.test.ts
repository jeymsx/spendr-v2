import { describe, it, expect } from 'vitest'

import { cardsNow, owedThrough } from '@/features/payday/lib/cardNow'

import { creditCardBills, nextBillLeft, paidAhead, upcomingDueDate } from './creditBills'
import { getCreditStatus } from './creditCycle'
import { creditStatements } from './creditStatements'
import { chargeNamed, paidForOf } from './paidFor'
import { payableMonths } from './payFor'

import type { Account, Transaction } from '@/types'

/**
 * An installment month paid before it is billed comes off its own bill. Two
 * months of one plan paid early used to make the first bill smaller by both,
 * and the bill said nothing had been paid.
 */

/* A cycle from the 26th to the 25th, due on the 5th. */
const card: Account = { name: 'Card', type: 'credit', creditLimit: 20000, cutoffDate: 26, dueDate: 5 }
const day = (m: number, d: number, y = 2026) => new Date(y, m - 1, d, 12)
const charge = (txId: string, date: Date, amount: number, description = txId): Transaction => ({
  txId,
  type: 'expense',
  account: 'Card',
  amount,
  description,
  date: date.toISOString(),
})
const pay = (date: Date, amount: number, forTxId?: string, over: Partial<Transaction> = {}): Transaction => ({
  txId: `pay-${date.getTime()}-${forTxId ?? ''}`,
  type: 'transfer',
  fromAccount: 'Bank',
  toAccount: 'Card',
  amount,
  date: date.toISOString(),
  ...(forTxId ? { settles: [{ syncId: null, txId: forTxId, delta: amount }] } : {}),
  ...over,
})

const PLAN = [
  charge('k1', day(10, 29), 200, 'Kettle (1/3)'),
  charge('k2', day(11, 29), 201, 'Kettle (2/3)'),
  charge('k3', day(12, 29), 200, 'Kettle (3/3)'),
]
/* The first bill paid in full, then the last two months of the plan paid
   early, then more bought on the same statement as the second month. */
const early = (first?: string, second?: string) => [
  ...PLAN,
  pay(day(11, 27), 200),
  pay(day(11, 28), 201, first),
  pay(new Date(day(11, 28).getTime() + 6000), 200, second),
  charge('shoes', day(12, 12), 3000),
]
const linked = early('k2', 'k3')
const now = day(12, 29)

describe('a payment for an installment month', () => {
  it('leaves this bill short by its own month only, and counts it as paid', () => {
    const s = getCreditStatus(card, linked, now)
    expect(s.thisTotal).toBe(3201)
    expect(s.stmtOutstanding).toBe(3000)
    expect(s.totalPayments).toBe(201)
    expect(s.early).toBe(201)
    expect(s.payments).toHaveLength(1)
    expect(s.heldNext).toBe(200)
    expect(s.heldNextPayments).toHaveLength(1)
  })

  it('never changes what the card owes in all', () => {
    const a = getCreditStatus(card, early(), now)
    const b = getCreditStatus(card, linked, now)
    expect(b.signedBalance).toBe(a.signedBalance)
    expect(b.currentBalance).toBe(3000)
    expect(b.availableCredit).toBe(a.availableCredit)
  })

  it('takes the later month off the later bill, once that closes', () => {
    const txs = [...linked, pay(day(1, 3, 2027), 3000)]
    const running = getCreditStatus(card, txs, day(1, 4, 2027))
    expect(running.stmtOutstanding).toBe(0)
    expect(paidAhead(running)).toBe(200)
    expect(nextBillLeft(running)).toBe(0)
    expect(upcomingDueDate(running, 5)).toBeNull()
    const closed = getCreditStatus(card, txs, day(1, 27, 2027))
    expect(closed.stmtOutstanding).toBe(0)
    expect(closed.stmtPaid).toBe(true)
    expect(closed.totalPayments).toBe(200)
  })

  it('tells the same story in the statement history', () => {
    const [latest, before] = creditStatements(card, linked, now)
    expect(latest).toMatchObject({
      total: 3201,
      carriedIn: 0,
      balance: 3201,
      paid: 201,
      remaining: 3000,
      status: 'due',
    })
    expect(before).toMatchObject({ total: 200, paid: 200, remaining: 0, status: 'paid' })
  })

  it('agrees with the history on every day of the plan', () => {
    for (const txs of [linked, early(), early('k3', 'k2'), early('k3'), early('k3', 'k3'), early('gone', 'k2')])
      for (let i = 0; i < 130; i++) {
        const on = new Date(2026, 9, 27 + i, 9)
        const s = getCreditStatus(card, txs, on)
        const newest = creditStatements(card, txs, on).find(x => x.latest)
        expect(Math.max(0, newest?.remaining ?? 0)).toBeCloseTo(s.stmtOutstanding, 5)
        expect(s.signedBalance).toBeCloseTo(getCreditStatus(card, early(), on).signedBalance, 5)
      }
  })

  it('puts only this bill on the bills list', () => {
    const [bill] = creditCardBills({ accounts: [card], transactions: linked, today: now })
    expect(bill.amount).toBe(3000)
  })

  it('is not money to spend before that month comes', () => {
    expect(owedThrough('Card', linked, '2026-12-28')).toBe(3000)
    expect(owedThrough('Card', linked, '2026-12-29')).toBe(3000)
    const [c] = cardsNow({ accounts: [card], transactions: linked, now: day(12, 28), end: day(12, 29) })
    expect(c.owed).toBe(3000)
    expect(c.toPay?.amount).toBe(3000)
  })

  it('leaves what was paid over the month as an ordinary payment', () => {
    const txs = [...PLAN, pay(day(11, 27), 200), pay(day(11, 28), 500, 'k3')]
    const s = getCreditStatus(card, txs, now)
    expect(s.heldNext).toBe(200)
    expect(s.creditIn).toBe(300)
    expect(s.stmtOutstanding).toBe(0)
  })

  it('is ordinary again when the charge is gone, or was made after its bill closed', () => {
    const gone = linked.filter(t => t.txId !== 'k3')
    expect(getCreditStatus(card, gone, now).heldNext).toBe(0)
    expect(getCreditStatus(card, gone, now).stmtOutstanding).toBe(2800)
    const late = [...PLAN, pay(day(11, 27), 200, 'k1')]
    expect(getCreditStatus(card, late, day(11, 28))).toMatchObject({ totalPayments: 200, early: 0, stmtOutstanding: 0 })
  })

  it('counts what reached the card, in its own currency', () => {
    const txs = [...PLAN, pay(day(11, 28), 4, 'k3', { toAmount: 200, toCurrency: 'PHP' })]
    expect(getCreditStatus(card, txs, now).heldNext).toBe(200)
  })

  it('never counts two payments for more than the charge', () => {
    const map = paidForOf('Card', early('k2', 'k2'))
    expect([...map.values()].map(p => p.amount)).toEqual([201])
  })

  it('is not mistaken for a debt paid back', () => {
    expect(chargeNamed(pay(now, 5, undefined, { settles: [{ syncId: 'debt', delta: 5 }] }))).toBeNull()
    expect(chargeNamed({ type: 'inflow', settles: [{ syncId: null, txId: 'k2', delta: 5 }] })).toBeNull()
  })
})

describe('money paid early that names nothing', () => {
  it('still comes off the next bill, and is counted as paid on it', () => {
    const s = getCreditStatus(card, early(), now)
    expect(s.stmtOutstanding).toBe(2800)
    expect(s.creditIn).toBe(401)
    expect(s.stmtOutstanding + s.totalPayments + s.creditIn).toBe(s.thisTotal)
  })
})

describe('payableMonths', () => {
  it('offers the months not billed yet, less what is paid for them, with their due dates', () => {
    const txs = [...PLAN, charge('plain', day(12, 28), 90)]
    const months = payableMonths(card, getCreditStatus(card, txs, day(11, 28)))
    expect(months.map(m => [m.txId, m.amount, m.due?.getMonth()])).toEqual([
      ['k2', 201, 0],
      ['k3', 200, 1],
    ])
    expect(payableMonths(card, getCreditStatus(card, linked, now))).toEqual([])
  })
})
