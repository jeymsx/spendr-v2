import { describe, expect, it } from 'vitest'

import { buildReminders } from './reminders'

import type { Transaction, TripRow } from '@/types'

const trip = (over: Partial<TripRow> = {}): TripRow =>
  ({
    tag: 'baguio',
    start: '2026-12-18',
    end: '2026-12-20',
    budget: 6000,
    currency: 'PHP',
    updatedAt: '2026-12-01',
    ...over,
  }) as TripRow
const spent = (amount: number, d: number): Transaction =>
  ({
    type: 'expense',
    amount,
    category: 'Food',
    account: 'Cash',
    tags: ['baguio'],
    date: new Date(2026, 11, d, 12).toISOString(),
  }) as Transaction
const list = (now: Date, input: Parameters<typeof buildReminders>[0] = {}) =>
  buildReminders({ trips: [trip()], now, ...input })
const nights = (now: Date, input: Parameters<typeof buildReminders>[0] = {}) =>
  list(now, input).filter(r => r.tag.startsWith('trip:'))

describe('what is left of a trip', () => {
  it('comes at 9 on each of its nights, and no other', () => {
    const r = nights(new Date(2026, 11, 10, 12))
    expect(r.map(x => x.tag)).toEqual(['trip:baguio:2026-12-18', 'trip:baguio:2026-12-19', 'trip:baguio:2026-12-20'])
    expect(r.map(x => new Date(x.fireAt).getHours())).toEqual([21, 21, 21])
    expect(r[0].url).toBe('/tags/baguio')
  })

  it('says what is left, and what that is a day', () => {
    // The hotel, paid before it began, is part of it.
    const r = nights(new Date(2026, 11, 18, 15), { transactions: [spent(1800, 2), spent(1200, 18)] })
    expect(r.map(x => [x.title, x.body])).toEqual([
      ['₱3,000 left for #baguio', 'About ₱1,500 a day for 2 more days.'],
      ['₱3,000 left for #baguio', 'One more day to go.'],
      ['₱3,000 left for #baguio', 'It was the last day. ₱3,000 of ₱6,000 so far.'],
    ])
  })

  it('says when it is over, and only that', () => {
    const [r] = nights(new Date(2026, 11, 19, 15), { transactions: [spent(6400, 18)] })
    expect(r).toMatchObject({ title: '#baguio is ₱400 over', body: '₱6,400 of ₱6,000 so far.' })
  })

  it('leaves out tonight once 9 has passed', () => {
    expect(nights(new Date(2026, 11, 19, 21, 5)).map(x => x.tag)).toEqual(['trip:baguio:2026-12-20'])
    expect(nights(new Date(2026, 11, 21, 9))).toEqual([])
  })

  it('needs both dates and a budget', () => {
    const now = new Date(2026, 11, 18, 9)
    expect(nights(now, { trips: [trip({ budget: null })] })).toEqual([])
    expect(nights(now, { trips: [trip({ start: null, end: null })] })).toEqual([])
  })

  it('goes by the newest, when two devices each made one', () => {
    const now = new Date(2026, 11, 18, 9)
    const r = nights(now, { trips: [trip(), trip({ budget: 9000, updatedAt: '2026-12-05' })] })
    expect(r).toHaveLength(3)
    expect(r[0].title).toBe('₱9,000 left for #baguio')
  })

  it('takes the place of the check-in on those days', () => {
    const r = list(new Date(2026, 11, 17, 9), { nudge: '20:00' })
    const days = (kind: string) => r.filter(x => x.tag.startsWith(kind)).map(x => x.tag.slice(-10))
    expect(days('nudge:').slice(0, 2)).toEqual(['2026-12-17', '2026-12-21'])
  })
})
