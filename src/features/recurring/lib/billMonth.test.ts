import { describe, expect, it } from 'vitest'

import { markWords, marksByDay, marksIn, monthFigure } from './billMonth'

import type { BillMonthInput } from './billMonth'
import type { EnrichedRecurring } from './recurringList'
import type { Transaction } from '@/types'

const TODAY = '2026-12-24'
const rec = (over: Partial<EnrichedRecurring>) =>
  ({
    id: 1,
    syncId: 'spotify',
    name: 'Spotify',
    type: 'expense',
    amount: 100,
    frequency: 'monthly',
    account: 'GCash',
    active: true,
    nextDate: '2027-01-16',
    ...over,
  }) as EnrichedRecurring
const charge = (over: Partial<Transaction>) =>
  ({
    id: 9,
    type: 'expense',
    amount: 100,
    date: '2026-12-17T02:00:00.000Z',
    recurringSyncId: 'spotify',
    ...over,
  }) as Transaction
const input = (over: Partial<BillMonthInput>): BillMonthInput => ({
  recurring: [],
  transactions: [],
  cardBills: [],
  loanDues: [],
  today: TODAY,
  ...over,
})
const on = (days: ReturnType<typeof marksByDay>) =>
  Object.fromEntries([...days].map(([d, ms]) => [d, ms.map(m => `${m.name} ${m.state}`)]))

describe('what falls on each day', () => {
  it('ticks the day a charge was due, not the day it was paid', () => {
    const days = marksByDay(
      input({ recurring: [rec({})], transactions: [charge({ recurringPrevDate: '2026-12-16' })] }),
      '2027-02',
    )
    expect(on(days)).toEqual({
      '2026-12-16': ['Spotify paid'],
      '2027-01-16': ['Spotify due'],
      '2027-02-16': ['Spotify due'],
    })
  })

  it('says nothing of a past month no charge was made in', () => {
    const days = marksByDay(input({ recurring: [rec({})] }), '2027-01')
    expect(marksIn(days, '2026-11')).toEqual([])
  })

  it('puts a twice a month bill on both its days', () => {
    const days = marksByDay(
      input({ recurring: [rec({ frequency: 'semimonthly', semiDays: [14, 29], nextDate: '2026-12-29' })] }),
      '2027-01',
    )
    expect([...days.keys()]).toEqual(['2026-12-29', '2027-01-14', '2027-01-29'])
  })

  it('keeps the 31st through a shorter month', () => {
    const days = marksByDay(input({ recurring: [rec({ dueDay: 31, nextDate: '2027-01-31' })] }), '2027-03')
    expect([...days.keys()]).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
  })

  it('leaves a paused bill out of what is coming, but not of what was paid', () => {
    const days = marksByDay(
      input({ recurring: [rec({ active: false })], transactions: [charge({ recurringPrevDate: '2026-12-16' })] }),
      '2027-01',
    )
    expect(on(days)).toEqual({ '2026-12-16': ['Spotify paid'] })
  })

  it('does not give a charge to another bill that has the same local id', () => {
    const days = marksByDay(
      input({
        recurring: [rec({ id: 1, syncId: 'gym', name: 'Gym', active: false })],
        transactions: [charge({ recurringId: 1, recurringPrevDate: '2026-12-16' })],
      }),
      '2027-01',
    )
    expect(days.size).toBe(0)
  })

  it('leads a shared day with what is owed', () => {
    const days = marksByDay(
      input({
        recurring: [
          rec({ id: 1, name: 'Savings', type: 'transfer', nextDate: '2026-12-29' }),
          rec({ id: 2, name: 'Salary', type: 'inflow', nextDate: '2026-12-29' }),
          rec({ id: 3, name: 'Rent', nextDate: '2026-12-29' }),
        ],
      }),
      '2026-12',
    )
    expect(days.get('2026-12-29')!.map(m => m.name)).toEqual(['Rent', 'Salary', 'Savings'])
  })
})

describe('the figure over it', () => {
  const recurring = [
    rec({}),
    rec({ id: 2, syncId: 'rent', name: 'Rent', amount: 500, nextDate: '2026-12-30' }),
    rec({ id: 3, syncId: 'gym', name: 'Gym', amount: 70, nextDate: '2026-11-28' }),
    rec({ id: 4, syncId: 'pay', name: 'Salary', type: 'inflow', amount: 9000, nextDate: '2026-12-29' }),
  ]
  const days = marksByDay(input({ recurring, transactions: [charge({ recurringPrevDate: '2026-12-16' })] }), '2027-02')

  it('is what is left this month, with a late one from the last in it', () => {
    // Rent, and the gym for November 28 and December 28. Not pay, and not what was paid.
    expect(monthFigure(days, '2026-12', TODAY)).toEqual({ label: 'Bills left in December', amount: 640, count: 3 })
  })

  it('is every bill of a month ahead', () => {
    expect(monthFigure(days, '2027-01', TODAY)).toEqual({ label: 'Bills in January', amount: 670, count: 3 })
  })

  it('is what was paid in a month gone by', () => {
    expect(monthFigure(days, '2026-12', '2027-01-05')).toEqual({
      label: 'Bills paid in December',
      amount: 100,
      count: 1,
    })
  })
})

describe('the words for a day', () => {
  const only = (over: Partial<EnrichedRecurring>) =>
    [...marksByDay(input({ recurring: [rec(over)] }), '2026-12').values()].flat()[0]

  it('calls a late bill overdue, and late pay or a late transfer waiting', () => {
    expect(markWords(only({ nextDate: '2020-01-01', frequency: 'annual' })).tone).toBe('late')
    expect(markWords(only({ type: 'inflow', nextDate: '2020-01-01' }))).toEqual({
      text: 'Not marked yet',
      tone: 'waiting',
    })
    expect(markWords(only({ type: 'transfer', nextDate: '2020-01-01' }))).toEqual({
      text: 'Not moved yet',
      tone: 'waiting',
    })
  })
})
