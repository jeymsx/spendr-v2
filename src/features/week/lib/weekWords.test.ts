import { describe, expect, it } from 'vitest'

import {
  apartWords,
  ideaWords,
  rowWords,
  sizeWords,
  triedWords,
  weekBody,
  weekDates,
  weekIn,
  weekUrl,
} from './weekWords'

import type { WeekLook, WeekRow } from './weekLook'

const w = (over: Partial<WeekLook> = {}): WeekLook => ({
  from: new Date(2026, 11, 14),
  to: new Date(2026, 11, 20),
  spent: 6240,
  usual: 5140,
  size: 'more',
  rows: [],
  apart: [],
  tried: null,
  idea: null,
  ...over,
})
const row = (over: Partial<WeekRow> = {}): WeekRow => ({
  name: 'Shopping',
  category: null,
  spent: 2400,
  usual: 1500,
  by: 900,
  more: true,
  reason: '2 more purchases than usual',
  ...over,
})

describe('the words', () => {
  it('names the month once, unless the week crosses into another', () => {
    expect(weekDates(w())).toBe('Dec 14 to 20')
    expect(weekDates({ from: new Date(2026, 10, 30), to: new Date(2026, 11, 6) })).toBe('Nov 30 to Dec 6')
  })

  it('says how far from usual, or that it was ordinary', () => {
    expect(sizeWords(w())).toBe('₱1,100 more than your usual week')
    expect(sizeWords(w({ spent: 4000, size: 'less' }))).toBe('₱1,140 less than your usual week')
    expect(sizeWords(w({ size: 'usual' }))).toBe('An ordinary week for you')
    expect(weekBody(w())).toBe('₱6,240 spent, ₱1,100 more than usual.')
    expect(weekBody(w({ size: 'usual' }))).toBe('An ordinary one. ₱6,240 spent.')
  })

  it('lists what is not counted', () => {
    expect(apartWords([])).toBeNull()
    expect(apartWords([{ what: 'bills', amount: 6000 }])).toBe('Not counting ₱6,000 of bills.')
    expect(
      apartWords([
        { what: 'bills', amount: 6000 },
        { what: 'plan', amount: 24000 },
        { what: 'trip', tag: 'baguio', amount: 7500 },
      ]),
    ).toBe('Not counting ₱6,000 of bills, ₱24,000 in installments and ₱7,500 on #baguio.')
  })

  it('has a detail for every row', () => {
    expect(rowWords(row()).sub).toBe('2 more purchases than usual')
    expect(rowWords(row({ more: false, reason: '' })).sub).toBe('Usually about ₱1,500')
    expect(rowWords(row({ usual: 0, reason: '' })).sub).toBe('Most weeks have none')
  })

  it('says how it went either way, and how it is going', () => {
    const t = { category: 'Food', limit: 1500, spent: 1320, kept: true }
    expect(triedWords(t)).toMatchObject({ text: 'Food stayed within ₱1,500', sub: 'It came to ₱1,320' })
    expect(triedWords({ ...t, spent: 1900, kept: false })).toMatchObject({
      text: 'Food came to ₱1,900',
      sub: 'You were trying for ₱1,500',
    })
    expect(ideaWords({ category: 'Food', limit: 1500 }, null).label).toBe('Try this week')
    expect(ideaWords({ category: 'Food', limit: 1500 }, 400)).toMatchObject({
      label: 'Trying this week',
      sub: '₱400 so far',
    })
  })
})

it('finds its week in the address it wrote', () => {
  expect(weekUrl(new Date(2026, 11, 14))).toBe('/?week=2026-12-14')
  expect(weekIn('?week=2026-12-14')).toEqual(new Date(2026, 11, 14))
  expect(weekIn('?week=soon')).toBeNull()
  expect(weekIn('')).toBeNull()
})
