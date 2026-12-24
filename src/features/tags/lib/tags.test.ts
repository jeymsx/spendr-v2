import { describe, expect, it } from 'vitest'

import { spendingRows } from '@/features/transactions/lib/installments'

import {
  daysCounted,
  dropTyping,
  isOutside,
  missedBy,
  rowsWith,
  sameTags,
  tagChoices,
  tagFields,
  tagsOn,
  tagTotals,
  takeTags,
  tripFor,
  tripMoney,
  tripPhase,
  typingTag,
} from './tags'

import type { Transaction, TripRow } from '@/types'

const tx = (over: Partial<Transaction>): Transaction => ({
  type: 'expense',
  amount: 100,
  date: '2026-07-04T04:00:00.000Z',
  category: 'Food',
  account: 'Cash',
  ...over,
})
const trip = (over: Partial<TripRow>): TripRow => ({
  tag: 'baguio',
  start: '2026-07-03',
  end: '2026-07-05',
  budget: 6000,
  updatedAt: '2026-07-01T00:00:00.000Z',
  ...over,
})

describe('reading tags out of what was typed', () => {
  it('takes them out, wherever they are', () => {
    expect(takeTags('lunch #Baguio')).toEqual({ text: 'lunch', tags: ['baguio'] })
    expect(takeTags('#baguio bus fare')).toEqual({ text: 'bus fare', tags: ['baguio'] })
    expect(takeTags('hotel #baguio #family_trip')).toEqual({ text: 'hotel', tags: ['baguio', 'family-trip'] })
    expect(takeTags('#baguio')).toEqual({ text: '', tags: ['baguio'] })
  })
  it('leaves numbers and other uses of # alone', () => {
    expect(takeTags('order #1042')).toEqual({ text: 'order #1042', tags: [] })
    expect(takeTags('C#minor lessons')).toEqual({ text: 'C#minor lessons', tags: [] })
    expect(takeTags('plain   words ')).toEqual({ text: 'plain   words ', tags: [] })
  })
  it('knows the one being typed', () => {
    expect(typingTag('lunch #')).toBe('')
    expect(typingTag('lunch #Bag')).toBe('bag')
    expect(typingTag('lunch #bag ')).toBeNull()
    expect(typingTag('lunch')).toBeNull()
    expect(dropTyping('lunch #bag')).toBe('lunch')
    expect(dropTyping('#')).toBe('')
  })
})

describe('trips', () => {
  it('starts new entries on its days with its tag, the latest trip first', () => {
    const trips = [trip({}), trip({ tag: 'summer', start: '2026-06-01', end: '2026-08-31' })]
    expect(tagsOn(trips, '2026-07-03')).toEqual(['baguio', 'summer'])
    expect(tagsOn(trips, '2026-07-05')).toEqual(['baguio', 'summer'])
    expect(tagsOn(trips, '2026-07-06')).toEqual(['summer'])
    expect(tagsOn([trip({ start: null, end: null })], '2026-07-04')).toEqual([])
  })
  it('two devices each made one: the newest counts', () => {
    const newer = trip({ end: '2026-07-09', updatedAt: '2026-07-02T00:00:00.000Z' })
    expect(tripFor([trip({}), newer], 'baguio')).toBe(newer)
    expect(tagsOn([trip({ end: '2026-07-20' }), newer], '2026-07-15')).toEqual([])
  })
  it('keeps its spending out of the limits unless told not to', () => {
    expect(isOutside(['baguio'], [trip({})])).toBe(true)
    expect(isOutside(['baguio'], [trip({ outside: false })])).toBe(false)
    expect(isOutside(['work'], [trip({})])).toBe(false)
    expect(isOutside(null, [trip({})])).toBe(false)
    expect(tagFields(['#Baguio', 'baguio'], [trip({})])).toEqual({ tags: ['baguio'], outsideLimits: true })
    expect(tagFields([], [trip({})])).toEqual({ tags: null, outsideLimits: null })
  })
  it('says where it is against today', () => {
    expect(tripPhase(trip({}), '2026-07-01')).toBe('ahead')
    expect(tripPhase(trip({}), '2026-07-05')).toBe('on')
    expect(tripPhase(trip({}), '2026-07-06')).toBe('over')
    expect(tripPhase(trip({ start: null, end: null }), '2026-07-06')).toBe('open')
    expect(daysCounted('2026-07-03', '2026-07-05')).toBe(3)
    expect(daysCounted('2026-02-27', '2026-03-01')).toBe(3)
  })
  it('works out what is left, and what that is a day', () => {
    expect(tripMoney(trip({}), 6000, 1500, '2026-07-04')).toMatchObject({
      left: 4500,
      over: false,
      pct: 25,
      perDay: 2250,
    })
    expect(tripMoney(trip({}), 6000, 0, '2026-07-01')).toMatchObject({ perDay: 2000 })
    expect(tripMoney(trip({}), 6000, 7000, '2026-07-04')).toMatchObject({
      left: -1000,
      over: true,
      pct: 100,
      perDay: null,
    })
    expect(tripMoney(trip({}), 6000, 1500, '2026-07-10')).toMatchObject({ left: 4500, perDay: null })
    expect(tripMoney(trip({ budget: null }), 0, 1500, '2026-07-04')).toBeNull()
    // Money that came in for it can be more than it cost.
    expect(tripMoney(trip({}), 6000, -500, '2026-07-04')).toMatchObject({ left: 6500, pct: 0 })
  })
  it('offers what was bought on its days and is not tagged, and not the bills', () => {
    const rows = [
      tx({ id: 1 }),
      tx({ id: 2, tags: ['work'] }),
      tx({ id: 3, recurringSyncId: 'x' }),
      tx({ id: 4, date: '2026-07-09T04:00:00.000Z' }),
      tx({ id: 5, type: 'transfer' }),
      tx({ id: 6, adjust: 'correction' }),
      tx({ id: 7, amount: -50 }),
    ]
    expect(missedBy(rows, trip({})).map(t => t.id)).toEqual([1])
    expect(missedBy(rows, trip({ start: null, end: null }))).toEqual([])
  })
})

describe('adding them up', () => {
  it('counts a row in each of its tags, and takes refunds and money in off', () => {
    const rows = [
      tx({ amount: 1000, tags: ['baguio', 'work'] }),
      tx({ amount: -200, tags: ['baguio'] }),
      tx({ type: 'inflow', amount: 300, tags: ['baguio'] }),
      tx({ amount: 50 }),
      tx({ type: 'transfer', amount: 999, tags: ['baguio'] }),
      tx({ amount: 999, tags: ['baguio'], adjust: 'correction' }),
    ]
    expect(tagTotals(rows)).toEqual([
      { tag: 'work', net: 1000, spent: 1000, received: 0, count: 1 },
      { tag: 'baguio', net: 500, spent: 800, received: 300, count: 3 },
    ])
  })
  it('counts an installment plan once, at its whole price', () => {
    const plan = [1, 2, 3].map(n =>
      tx({
        id: n,
        amount: 500,
        installmentId: 'p',
        description: `Tent (${n}/3)`,
        date: `2026-0${6 + n}-04T04:00:00.000Z`,
        tags: ['camping'],
      }),
    )
    const total = { tag: 'camping', net: 1500, spent: 1500, received: 0, count: 1 }
    expect(tagTotals(spendingRows(plan))).toEqual([total])
    // As a page reads them: the plan's rows already folded, and narrowed after.
    expect(tagTotals(spendingRows(plan).filter(t => t.tags?.includes('camping')))).toEqual([total])
    expect(rowsWith(plan, 'camping')).toHaveLength(1)
  })
  it('knows two lists that say the same', () => {
    expect(sameTags(['a', 'b'], ['b', 'a'])).toBe(true)
    expect(sameTags(null, [])).toBe(true)
    expect(sameTags(['a'], ['a', 'b'])).toBe(false)
  })
})

describe('choosing one', () => {
  const rows = [
    ...Array.from({ length: 5 }, () => tx({ tags: ['work'] })),
    ...Array.from({ length: 2 }, () => tx({ tags: ['baguio'] })),
    tx({ tags: ['network'] }),
  ]
  it('puts the trip that is on first, then the most used, and a trip nothing uses yet', () => {
    const trips = [trip({}), trip({ tag: 'cebu', start: '2026-09-01', end: '2026-09-04' })]
    expect(tagChoices({ transactions: rows, trips, day: '2026-07-04' }).map(c => [c.tag, c.count, c.on])).toEqual([
      ['baguio', 2, true],
      ['work', 5, false],
      ['network', 1, false],
      ['cebu', 0, false],
    ])
  })
  it('narrows by what is typed, those that start with it first', () => {
    expect(
      tagChoices({ transactions: [...rows, ...rows], trips: [], day: '2026-07-04', query: '#Wor' }).map(c => c.tag),
    ).toEqual(['work', 'network'])
  })
})
