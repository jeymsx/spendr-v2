import { describe, expect, it } from 'vitest'

import { saidOn } from './weekTime'

import type { PayPeriod } from '@/features/payday/lib/payPeriod'

const MONDAY = new Date(2026, 11, 21)
const period = (over: Partial<PayPeriod>): PayPeriod => ({
  from: new Date(2026, 11, 15),
  until: new Date(2026, 11, 30),
  days: 9,
  kind: 'payday',
  landed: null,
  planned: false,
  ...over,
})
const day = (over: Parameters<typeof saidOn>[1]) => saidOn(MONDAY, over).getDate()

describe('saidOn', () => {
  it('is Monday', () => {
    expect(day({})).toBe(21)
    expect(day({ period: period({}) })).toBe(21)
  })

  it('waits a day for pay that came in, planned or not', () => {
    const landed = { date: new Date(2026, 11, 21, 8), amount: 20000 }
    expect(day({ period: period({ landed }) })).toBe(22)
    expect(day({ period: period({ landed, planned: true }) })).toBe(22)
  })

  it('and for pay expected that day', () => {
    expect(day({ period: period({ until: MONDAY }) })).toBe(22)
    expect(day({ period: period({ until: MONDAY, kind: 'waiting' }) })).toBe(22)
    // Without a payday it is only a stretch of two weeks.
    expect(day({ period: period({ until: MONDAY, kind: 'window' }) })).toBe(21)
  })

  it('and for pay that was only logged that day', () => expect(day({ paidOn: '2026-12-21' })).toBe(22))

  it('but no later than Thursday', () => {
    const landed = { date: new Date(2026, 11, 22), amount: 1 }
    expect(day({ paidOn: '2026-12-21', period: period({ landed, until: new Date(2026, 11, 23) }) })).toBe(24)
  })
})
