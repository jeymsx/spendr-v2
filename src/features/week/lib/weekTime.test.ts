import { describe, expect, it } from 'vitest'

import { saidOn } from './weekTime'

import type { PayPeriod } from '@/features/payday/lib/payPeriod'

/** A day of this week in December 2026: the 21st is a Monday. */
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour)
const period = (over: Partial<PayPeriod>): PayPeriod => ({
  from: at(15, 0),
  until: at(30, 0),
  days: 9,
  kind: 'payday',
  landed: null,
  planned: false,
  ...over,
})
const day = (now: Date, over: Parameters<typeof saidOn>[1] = {}) => saidOn(now, over).getDate()

describe('saidOn', () => {
  it('is this morning', () => {
    expect(day(at(21))).toBe(21)
    expect(day(at(21), { period: period({}) })).toBe(21)
    expect(saidOn(at(21), {}).getHours()).toBe(0)
  })

  it('is tomorrow once "Your pay is in" was said today, whichever day that is', () => {
    expect(day(at(21), { paidOn: '2026-12-21' })).toBe(22)
    expect(day(at(24), { paidOn: '2026-12-24' })).toBe(25)
  })

  it('is today again the day after, dated today', () => expect(day(at(22), { paidOn: '2026-12-21' })).toBe(22))

  it('waits one day for pay expected on the Monday, and not all week for pay that is late', () => {
    expect(day(at(21), { period: period({ until: at(21, 0), kind: 'waiting' }) })).toBe(22)
    expect(day(at(22), { period: period({ until: at(22, 0), kind: 'waiting' }) })).toBe(22)
    // Without a payday it is only a stretch of two weeks.
    expect(day(at(21), { period: period({ until: at(21, 0), kind: 'window' }) })).toBe(21)
  })

  it('does not wait for money that is not announced', () => {
    const landed = { date: at(21, 0), amount: 500 }
    expect(day(at(21), { period: period({ landed, kind: 'window' }) })).toBe(21)
  })
})
