import { describe, expect, it } from 'vitest'

import { quickParse } from '@/features/logging/lib/quickParse'

import { listOf, tagsFor } from './list'
import { mergeLine } from './merge'
import { readSpeech, readText } from './readText'
import { rowsFor } from './save'

import type { Account, Category, TripRow } from '@/types'

const accounts = [{ name: 'GCash' }, { name: 'Cash' }, { name: 'BPI' }] as Account[]
const categories = [
  { name: 'Food', type: 'expense' },
  { name: 'Transpo', type: 'expense' },
  { name: 'Others', type: 'expense' },
] as Category[]
const today = new Date(2026, 11, 24, 12)
const ctx = { accounts, categories, today }
const trip = { tag: 'baguio', start: '2026-12-20', end: '2026-12-26', updatedAt: '2026-12-01' } as TripRow

const said = (text: string) => readText(text, 0, ctx).map(e => [e.what, e.amount, e.tags])

describe('a # in quick log', () => {
  it('is a tag, and not part of the name', () => {
    const p = quickParse('grab 250 gcash #baguio #Family Trip', ctx)
    expect(p).toMatchObject({ amount: 250, account: 'GCash', tags: ['baguio', 'family'] })
    expect(p.description).not.toMatch(/baguio|#/i)
  })
  it('with a number in it is still not an amount', () => {
    expect(quickParse('ramen 480 #japan2027', ctx)).toMatchObject({ amount: 480, tags: ['japan2027'] })
    expect(quickParse('#japan2027 ramen 480', ctx)).toMatchObject({ amount: 480, tags: ['japan2027'] })
  })
  it('that is only a number is not a tag', () => {
    expect(quickParse('refund order #1042 500', ctx).tags).toEqual([])
  })
  it('does not reach a transfer', () => {
    expect(quickParse('500 bpi to gcash #baguio', ctx)).toMatchObject({ type: 'transfer', tags: [] })
  })
})

describe('a # in a note, or said', () => {
  it('belongs to the thing it is beside', () => {
    expect(said('grab 250 #work, kape 180')).toEqual([
      ['Grab', 250, ['work']],
      ['Kape', 180, undefined],
    ])
  })
  it('at the end is for all of them', () => {
    const all = [
      ['Grab', 250, ['baguio']],
      ['Kape', 180, ['baguio']],
    ]
    expect(said('grab 250, kape 180 #baguio')).toEqual(all)
    expect(said('grab 250, kape 180, #baguio')).toEqual(all)
    expect(said('#baguio: grab 250, kape 180')).toEqual(all)
  })
  it('can be spoken', () => {
    expect(readSpeech('grab 250 hashtag Baguio', ctx)[0]).toMatchObject({ what: 'Grab', amount: 250, tags: ['baguio'] })
  })
  it('stays when smart logging splits the line', () => {
    const mine = readText('sari sari 120 45 #baguio', 0, ctx)
    const read = mergeLine(mine, [
      { type: 'expense', what: 'Chips', amount: 75, category: null, account: null, to: null, date: null },
      { type: 'expense', what: 'Water', amount: 45, category: null, account: null, to: null, date: null },
    ] as unknown as Parameters<typeof mergeLine>[1])
    for (const e of read) expect(e.tags).toEqual(['baguio'])
  })
})

describe('a trip, by its days', () => {
  const list = (text: string, fixes = {}, day = '2026-12-24') =>
    listOf(readText(text, 0, ctx), fixes, { day, account: 'Cash', trips: [trip] }, []).map(i => i.entry)

  it('puts its tag on what was spent in them, beside any that were written', () => {
    expect(list('kape 180')[0].tags).toEqual(['baguio'])
    expect(list('kape 180 #date')[0].tags).toEqual(['date', 'baguio'])
    expect(list('kape 180', {}, '2026-12-28')[0].tags).toBeUndefined()
  })
  it('goes by the entry’s own day', () => {
    expect(list('dec 21 kape 180', {}, '2026-12-28')[0].tags).toEqual(['baguio'])
  })
  it('leaves money in alone', () => {
    expect(tagsFor({ type: 'inflow', day: '2026-12-24' }, [trip])).toEqual([])
  })
  it('can be taken off', () => {
    expect(list('kape 180', { '0.0': { tags: [] } })[0].tags).toBeUndefined()
  })
  it('is written on the row, with what it does to the limits', () => {
    const save = (t: TripRow) => rowsFor(list('kape 180'), { day: '2026-12-24', categories, trips: [t], now: today })[0]
    expect(save(trip)).toMatchObject({ tags: ['baguio'], outsideLimits: true })
    expect(save({ ...trip, outside: false })).toMatchObject({ tags: ['baguio'], outsideLimits: null })
    expect(
      rowsFor(list('kape 180', {}, '2026-12-28'), { day: '2026-12-28', categories, now: today })[0],
    ).not.toHaveProperty('tags')
  })
})
