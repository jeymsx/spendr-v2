import { describe, expect, it } from 'vitest'

import { advanceNextDate, repeatsLabel, semiDaysLabel, semiDaysOf, snapToCutoff } from './recurring'

/**
 * Twice a month on days you choose: the 10th and the 25th, not only the
 * payroll cut-offs. 31 stands for the last day of whatever month it is.
 */
describe('semiDaysOf', () => {
  it('is the 15th and the last day when nothing, or nothing sensible, is set', () => {
    expect(semiDaysOf(null)).toEqual([15, 31])
    expect(semiDaysOf([10])).toEqual([15, 31])
    expect(semiDaysOf([10, 10])).toEqual([15, 31])
    expect(semiDaysOf([0, 40])).toEqual([15, 31])
  })

  it('keeps two days, earliest first', () => {
    expect(semiDaysOf([25, 10])).toEqual([10, 25])
  })
})

describe('advancing on chosen days', () => {
  const days = [10, 25]

  it('steps between the two, then into the next month', () => {
    expect(advanceNextDate('2026-12-10', 'semimonthly', null, days)).toBe('2026-12-25')
    expect(advanceNextDate('2026-12-25', 'semimonthly', null, days)).toBe('2027-01-10')
  })

  it('lands a date on neither on the next of the two', () => {
    expect(advanceNextDate('2026-12-12', 'semimonthly', null, days)).toBe('2026-12-25')
    expect(advanceNextDate('2026-12-03', 'semimonthly', null, days)).toBe('2026-12-10')
  })

  it('clamps a 30th to the end of February and goes back to the 30th after', () => {
    const late = [5, 30]
    expect(advanceNextDate('2027-02-05', 'semimonthly', null, late)).toBe('2027-02-28')
    expect(advanceNextDate('2027-02-28', 'semimonthly', null, late)).toBe('2027-03-05')
    expect(advanceNextDate('2027-03-05', 'semimonthly', null, late)).toBe('2027-03-30')
  })

  it('takes the last day as the last day of every month', () => {
    const end = [7, 31]
    expect(advanceNextDate('2026-11-07', 'semimonthly', null, end)).toBe('2026-11-30')
    expect(advanceNextDate('2026-12-07', 'semimonthly', null, end)).toBe('2026-12-31')
  })

  it('changes nothing for an item with no days set', () => {
    expect(advanceNextDate('2026-09-15', 'semimonthly')).toBe('2026-09-30')
    expect(advanceNextDate('2026-09-30', 'semimonthly', null, null)).toBe('2026-10-15')
  })
})

describe('snapToCutoff on chosen days', () => {
  it('starts on the first of the two on or after the date picked', () => {
    expect(snapToCutoff('2026-12-10', [10, 25])).toBe('2026-12-10')
    expect(snapToCutoff('2026-12-11', [10, 25])).toBe('2026-12-25')
    expect(snapToCutoff('2026-12-26', [10, 25])).toBe('2027-01-10')
    expect(snapToCutoff('2026-12-16')).toBe('2026-12-31')
  })
})

describe('the words', () => {
  it('says the days, and the last day as such', () => {
    expect(semiDaysLabel(null)).toBe('15th and last day')
    expect(semiDaysLabel([25, 10])).toBe('10th and 25th')
    expect(repeatsLabel({ frequency: 'semimonthly', semiDays: [1, 16] })).toBe('Twice a month, 1st and 16th')
    expect(repeatsLabel({ frequency: 'monthly' })).toBe('Monthly')
  })
})
