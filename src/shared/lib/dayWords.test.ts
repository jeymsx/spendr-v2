import { describe, it, expect } from 'vitest'

import { onDay, dayName, dueWords } from './dayWords'

// Local times throughout: the words are about the person's own calendar day.
const now = new Date(2026, 8, 28, 22, 30)

describe('onDay', () => {
  it('says today and tomorrow in words', () => {
    expect(onDay(new Date(2026, 8, 28, 1, 0), now)).toBe('today')
    expect(onDay(new Date(2026, 8, 29, 23, 59), now)).toBe('tomorrow')
  })

  it('dates any other day', () => {
    expect(onDay(new Date(2026, 8, 30), now)).toBe('on Sep 30')
    expect(onDay(new Date(2026, 8, 27), now)).toBe('on Sep 27')
  })

  // Late at night, a moment in the small hours of the next day is tomorrow,
  // not "today" because fewer than 24 hours separate them.
  it('counts calendar days, not 24-hour spans', () => {
    expect(onDay(new Date(2026, 8, 29, 0, 15), now)).toBe('tomorrow')
  })

  it('crosses month and year ends', () => {
    expect(onDay(new Date(2027, 0, 1), new Date(2026, 11, 31, 20))).toBe('tomorrow')
    expect(onDay(new Date(2026, 9, 1), new Date(2026, 8, 30))).toBe('tomorrow')
  })
})

describe('dayName', () => {
  it('capitalises the words and drops "on"', () => {
    expect(dayName(new Date(2026, 8, 28), now)).toBe('Today')
    expect(dayName(new Date(2026, 8, 29), now)).toBe('Tomorrow')
    expect(dayName(new Date(2026, 9, 5), now)).toBe('Oct 5')
  })
})

describe('dueWords', () => {
  it('gives the date, and words for today and tomorrow', () => {
    expect(dueWords(new Date(2026, 9, 12), now)).toEqual({ text: 'Due Oct 12', days: 14, late: false })
    expect(dueWords(new Date(2026, 8, 28), now).text).toBe('Due today')
    expect(dueWords(new Date(2026, 8, 29), now).text).toBe('Due tomorrow')
  })

  it('says how late, once the day has gone', () => {
    expect(dueWords(new Date(2026, 8, 27), now)).toEqual({ text: '1 day overdue', days: -1, late: true })
    expect(dueWords(new Date(2026, 8, 20), now).text).toBe('8 days overdue')
  })
})
