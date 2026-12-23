import { describe, expect, it } from 'vitest'

import { monthWeeks, monthWord, pickRange, rangeDays, rangeWords, shiftMonth } from './months'

describe('the days of a month', () => {
  it('starts on Monday and fills the first and last weeks', () => {
    const weeks = monthWeeks('2026-12')
    expect(weeks).toHaveLength(5)
    expect(weeks[0].map(d => d.day)).toEqual([30, 1, 2, 3, 4, 5, 6])
    expect(weeks[0][0].inMonth).toBe(false)
    expect(weeks[4].at(-1)!.date).toBe('2027-01-03')
  })

  it('is five weeks for the shortest month and six when it needs them', () => {
    expect(monthWeeks('2027-02')).toHaveLength(5)
    expect(monthWeeks('2027-05')).toHaveLength(6)
  })

  it('crosses the year either way', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(monthWord('2027-01')).toBe('January')
  })
})

describe('picking a range', () => {
  const none = { from: '', to: '' }

  it('takes the two ends, then starts again', () => {
    const one = pickRange(none, '2026-11-28')
    expect(one).toEqual({ from: '2026-11-28', to: '' })
    const two = pickRange(one, '2026-12-02')
    expect(two).toEqual({ from: '2026-11-28', to: '2026-12-02' })
    expect(pickRange(two, '2026-12-10')).toEqual({ from: '2026-12-10', to: '' })
  })

  it('turns an earlier second day round', () => {
    expect(pickRange({ from: '2026-12-02', to: '' }, '2026-11-28')).toEqual({ from: '2026-11-28', to: '2026-12-02' })
  })

  it('is one day when the same day is pressed twice', () => {
    const day = pickRange({ from: '2026-12-24', to: '' }, '2026-12-24')
    expect(rangeDays(day)).toBe(1)
    expect(rangeWords(day, '2026-12-24')).toBe('Dec 24')
  })

  it('says what it covers', () => {
    const range = { from: '2026-11-28', to: '2026-12-02' }
    expect(rangeWords(range, '2026-12-24')).toBe('Nov 28 to Dec 2')
    expect(rangeDays(range)).toBe(5)
    expect(rangeWords({ from: '2026-11-28', to: '' }, '2026-12-24')).toBe('From Nov 28')
    expect(rangeWords({ from: '', to: '2026-12-02' }, '2026-12-24')).toBe('Until Dec 2')
    expect(rangeWords(none, '2026-12-24')).toBeNull()
  })

  it('names the year when it is not this one', () => {
    expect(rangeWords({ from: '2025-12-28', to: '2026-01-03' }, '2026-12-24')).toBe('Dec 28, 2025 to Jan 3, 2026')
  })
})
