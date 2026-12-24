import { describe, expect, it, vi } from 'vitest'

import type { Transaction } from '@/types'

// Only what is worked out from the rows is under test, never a database.
vi.mock('@/db/db', () => ({ default: {}, dbReady: Promise.resolve() }))

const { recapMonthFrom } = await import('./useRecapMonth')

/** Noon in the middle of a month, so no clock can move it to another. */
const row = (month: string, more: Partial<Transaction> = {}) =>
  ({ date: `${month}-15T12:00:00.000Z`, type: 'expense', amount: 100, category: 'Food', ...more }) as Transaction
const NOW = new Date(2026, 9, 10)

describe('recapMonthFrom', () => {
  it('is the month asked for, when that month is over and has something in it', () => {
    expect(recapMonthFrom([row('2026-07'), row('2026-08'), row('2026-09')], '2026-07', NOW)).toBe('2026-07')
  })
  it('is the latest month that has something, when the one asked for is empty or still going', () => {
    expect(recapMonthFrom([row('2026-07'), row('2026-05')], '2026-08', NOW)).toBe('2026-07')
    expect(recapMonthFrom([row('2026-09'), row('2026-10')], '2026-10', NOW)).toBe('2026-09')
    expect(recapMonthFrom([row('2026-05'), row('2026-09'), row('2026-07')], null, NOW)).toBe('2026-09')
  })
  it('is null when no month is over with anything in it', () => {
    expect(recapMonthFrom([], null, NOW)).toBeNull()
    expect(recapMonthFrom([row('2026-10')], null, NOW)).toBeNull()
  })
  it('does not count money moved between your own accounts', () => {
    expect(recapMonthFrom([row('2026-08'), row('2026-09', { type: 'transfer' })], null, NOW)).toBe('2026-08')
  })
})
