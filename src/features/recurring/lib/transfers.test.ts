import { describe, expect, it } from 'vitest'

import { isBillRecurring, isIncomeRecurring, isTransferRecurring } from './recurring'
import { activeTransfers, dueTransfers, transferDays, transferLine, transferMessage } from './transfers'

import type { Recurring } from '@/types'

/**
 * Recurring transfers: which are due, and how a day's worth is worded. The
 * bell and push reminders both read these, so they are pinned here once.
 */

const t = (over: Partial<Recurring> = {}): Recurring => ({
  id: 1,
  name: 'To BPI savings',
  type: 'transfer',
  amount: 10000,
  account: 'Payroll',
  toAccount: 'BPI savings',
  frequency: 'semimonthly',
  nextDate: '2026-12-15',
  active: true,
  ...over,
})

describe('the kinds', () => {
  it('tells a transfer from a bill and from pay', () => {
    expect(isTransferRecurring(t())).toBe(true)
    expect(isBillRecurring(t())).toBe(false)
    expect(isIncomeRecurring(t())).toBe(false)
    expect(isBillRecurring({ type: 'expense' })).toBe(true)
    // A row from before the type column is a bill.
    expect(isBillRecurring({})).toBe(true)
    expect(isBillRecurring({ type: 'inflow' })).toBe(false)
  })
})

describe('activeTransfers and dueTransfers', () => {
  const rows = [
    t({ id: 1, nextDate: '2026-12-31' }),
    t({ id: 2, nextDate: '2026-12-15', name: 'To GCash', toAccount: 'GCash', amount: 2000 }),
    t({ id: 3, nextDate: '2026-12-10', active: false }),
    t({ id: 4, type: 'expense', name: 'Rent', nextDate: '2026-12-01' }),
    t({ id: 5, nextDate: '2026-12-01' }),
  ]

  it('leaves out bills and paused ones, soonest first', () => {
    expect(activeTransfers(rows).map(r => r.id)).toEqual([5, 2, 1])
  })

  it('is due on its day and stays due until moved or skipped', () => {
    expect(dueTransfers(rows, '2026-12-15').map(r => r.id)).toEqual([5, 2])
    expect(dueTransfers(rows, '2026-11-30')).toEqual([])
  })
})

describe('transferMessage', () => {
  it('names where one goes, and how much from where', () => {
    const m = transferMessage([t()])
    expect(m.title).toBe('Move money to BPI savings')
    expect(m.body).toMatch(/10,000\.00 from Payroll$/)
  })

  it('makes several on one day one message', () => {
    const m = transferMessage([t(), t({ id: 2, toAccount: 'GCash', amount: 2000 })])
    expect(m.title).toBe('2 transfers to make')
    expect(m.body).toMatch(/10,000\.00 to BPI savings, .*2,000\.00 to GCash$/)
  })

  it('says something useful with no destination yet', () => {
    expect(transferMessage([t({ toAccount: null })]).title).toBe('Money to move')
    expect(transferLine(t({ toAccount: null }))).toMatch(/10,000\.00$/)
  })
})

describe('transferDays', () => {
  it('lists each day one falls on, with every one on it', () => {
    const days = transferDays(
      [t(), t({ id: 2, toAccount: 'GCash', frequency: 'monthly', nextDate: '2026-12-15', dueDay: 15 })],
      '2026-12-14',
      '2027-01-20',
    )
    expect(days.map(d => [d.date, d.items.map(r => r.id)])).toEqual([
      ['2026-12-15', [1, 2]],
      ['2026-12-31', [1]],
      ['2027-01-15', [1, 2]],
    ])
  })

  it('starts from the given day, so a past date is not scheduled again', () => {
    const days = transferDays([t({ nextDate: '2026-12-15' })], '2026-12-20', '2027-01-01')
    expect(days.map(d => d.date)).toEqual(['2026-12-31'])
  })
})
