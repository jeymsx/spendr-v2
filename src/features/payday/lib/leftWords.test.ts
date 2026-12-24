import { describe, expect, it } from 'vitest'

import { leftToSpend } from './leftToSpend'
import {
  dayMoney,
  fewNames,
  figuresFor,
  freshPay,
  leftNote,
  leftRows,
  leftWords,
  periodWords,
  plainMoney,
  untilWords,
} from './leftWords'

import type { LeftInput } from './leftToSpend'
import type { Account, Recurring, Transaction } from '@/types'

const NOW = new Date(2026, 11, 18, 12)
const wallet: Account = { id: 1, name: 'Wallet', type: 'cash', balance: 30000, currency: 'PHP' }
const card: Account = {
  id: 2,
  syncId: 'c1',
  name: 'Card',
  type: 'credit',
  balance: 0,
  currency: 'PHP',
  cutoffDate: 12,
  dueDate: 5,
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
const bill = (name: string, amount: number): Recurring => ({
  id: name.length,
  name,
  type: 'expense',
  amount,
  frequency: 'monthly',
  nextDate: '2026-12-24',
  account: 'Wallet',
  active: true,
})
const paid: Transaction = {
  type: 'inflow',
  amount: 24000,
  date: new Date(2026, 11, 15, 9).toISOString(),
  account: 'Wallet',
  description: 'Salary',
}
const run = (over: Partial<LeftInput> = {}) =>
  leftToSpend({
    accounts: [wallet],
    transactions: [paid],
    recurring: [salary],
    debts: [],
    base: 'PHP',
    now: NOW,
    priceOf: t => t.amount ?? 0,
    ...over,
  })

describe('the figure and its line', () => {
  it('says what is left, and what that is a day', () => {
    const l = run({ accounts: [{ ...wallet, balance: 7500 }] })
    expect(leftWords(l)).toEqual({ value: 7500, label: 'left', line: '₱625 a day', sentence: false, short: false })
  })

  it('says how much is missing, plainly, when more is due than there is', () => {
    const l = run({ accounts: [{ ...wallet, balance: 1000 }], recurring: [salary, bill('Rent', 2200)] })
    expect(leftWords(l)).toMatchObject({ value: 1200, label: 'short', line: 'More is due than you have', short: true })
  })

  it('says so when it comes to nothing', () => {
    const l = run({ accounts: [{ ...wallet, balance: 2200 }], recurring: [salary, bill('Rent', 2200)] })
    expect(leftWords(l)).toMatchObject({ value: 0, label: 'left', line: 'All of it is spoken for' })
    expect(leftWords(run({ accounts: [{ ...wallet, balance: 0 }] })).line).toBe('Nothing to spend from right now')
    expect(leftWords(run({ accounts: [] })).line).toBe('No account to spend from yet')
  })

  it('names the account left out before anything else, when nothing is left without it', () => {
    const payroll: Account = { id: 5, name: 'Payroll', type: 'bank', balance: 20000, currency: 'PHP' }
    const l = run({ accounts: [payroll], transactions: [{ ...paid, account: 'Payroll' }] })
    expect(leftWords(l).line).toBe('Payroll is not counted yet')
    // Not a warning until that is settled, and the pay is not said to be in this figure.
    const owing = run({
      accounts: [payroll],
      transactions: [{ ...paid, account: 'Payroll' }],
      recurring: [salary, bill('Rent', 2200)],
    })
    expect(leftWords(owing)).toMatchObject({ value: 2200, label: 'short', short: false })
    expect(leftRows(owing, NOW)[0].sub).toBe('Cash, wallets and banks you spend from')
  })

  it('has no daily amount on the last day', () => {
    expect(leftWords(run({ now: new Date(2026, 11, 29, 9) })).line).toBe('For today')
  })
})

describe('the figure and how far it runs, on one line', () => {
  it('joins the two, and leaves a sentence alone', () => {
    expect(leftNote(run({ accounts: [{ ...wallet, balance: 7500 }] }), NOW)).toBe('₱625 a day until Dec 30')
    const eve = new Date(2026, 11, 29, 9)
    expect(leftNote(run({ now: eve }), eve)).toBe('Until tomorrow')
    const short = run({ accounts: [{ ...wallet, balance: 1000 }], recurring: [salary, bill('Rent', 2200)] })
    expect(leftNote(short, NOW)).toBe('Short until Dec 30')
    expect(leftNote(run({ accounts: [] }), NOW)).toBe('No account to spend from yet')
  })
})

describe('how far it runs', () => {
  it('is a date, tomorrow, or until pay comes in', () => {
    const p = run().period
    expect(untilWords(p, NOW)).toBe('until Dec 30')
    expect(periodWords(p, NOW)).toBe('Until Dec 30')
    expect(periodWords(p, new Date(2026, 11, 29))).toBe('Until tomorrow')
    const late = new Date(2026, 11, 30, 9)
    expect(periodWords(run({ now: late }).period, late)).toBe('Until your pay comes in')
  })

  it('is a stretch of days with no payday to go by', () => {
    const p = run({ recurring: [], transactions: [] }).period
    expect(periodWords(p, NOW)).toBe('Next 2 weeks')
    expect(untilWords(p, NOW)).toBe('for the next 2 weeks')
  })
})

describe('the lines of the sum', () => {
  it('add up to the number, to the centavo', () => {
    const l = run({
      accounts: [{ ...wallet, balance: 30000.4 }, card],
      transactions: [
        paid,
        { type: 'expense', amount: 1234.56, date: new Date(2026, 11, 16).toISOString(), account: 'Card' },
        { type: 'expense', amount: 7600, date: new Date(2026, 11, 2).toISOString(), account: 'Card' },
      ],
      recurring: [salary, bill('Power', 2400.1), bill('Water', 610), bill('Internet', 1500)],
      floor: 500,
      trying: {
        keep: 1000,
        savings: 5000,
        cards: { c1: { choice: 'half', putOff: 3800, through: '2026-12-11' } },
        lines: [{ id: 'a', name: 'Gifts', amount: 900 }],
      },
    })
    const rows = leftRows(l, NOW)
    expect(rows.map(r => r.kind)).toEqual(['money', 'keep', 'bills', 'card', 'line', 'savings', 'floor'])
    expect(Math.round(rows.reduce((s, r) => s + r.amount, 0) * 100) / 100).toBe(l.left)
    expect(rows[0].sub).toBe('₱24,000 came in Dec 15')
    expect(rows[2]).toMatchObject({ title: 'Bills until Dec 30', sub: 'Internet, Power and 1 more' })
    expect(rows[3]).toMatchObject({ title: 'On Card', sub: '₱3,800 left for next payday' })
  })

  it('leaves out a line of nothing', () => {
    expect(leftRows(run(), NOW).map(r => r.kind)).toEqual(['money'])
  })
})

describe('how money is written', () => {
  it('drops the centavos only when there are none', () => {
    expect(plainMoney(7500)).toBe('₱7,500')
    expect(plainMoney(7500.4)).toBe('₱7,500.40')
    expect(figuresFor([1, 2, 3])(2)).toBe('₱2')
    expect(figuresFor([1, 2.5])(2)).toBe('₱2.00')
  })

  it('rounds a day down', () => {
    expect(dayMoney(625.99)).toBe('₱625')
    expect(dayMoney(3.5)).toBe('₱3.50')
  })

  it('names two at most', () => {
    expect(fewNames([])).toBe('')
    expect(fewNames(['A', 'B'])).toBe('A and B')
    expect(fewNames(['A', 'B', 'C', 'D'])).toBe('A, B and 2 more')
  })
})

describe('pay that has just come in', () => {
  const day = (n: number) => new Date(2026, 11, n, 12)

  it('is offered a plan for its first days', () => {
    expect(freshPay(run({ now: day(15) }), day(15))?.amount).toBe(24000)
    expect(freshPay(run({ now: day(18) }), day(18))).not.toBeNull()
    expect(freshPay(run({ now: day(19) }), day(19))).toBeNull()
  })

  it('is not once there is a plan, or with no next payday to plan to', () => {
    const plan = {
      from: '2026-12-15',
      until: '2026-12-30',
      keep: 0,
      savings: 0,
      cards: {},
      lines: [],
      currency: 'PHP',
      madeAt: '',
    }
    expect(freshPay(run({ now: day(15), plan }), day(15))).toBeNull()
    expect(freshPay(run({ now: day(15), recurring: [] }), day(15))).toBeNull()
  })
})
