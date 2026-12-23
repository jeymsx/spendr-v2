import { describe, it, expect } from 'vitest'

import { goalLine } from './goalLine'

import type { AllocatedGoal } from '@/types'

const today = new Date(2026, 11, 23, 9)
const money = (n: number) => `₱${n}`
const goal = (over: Partial<AllocatedGoal> = {}) =>
  ({ target: 80000, saved: 50000, linkedCount: 1, complete: false, archived: false, ...over }) as AllocatedGoal
const line = (over?: Partial<AllocatedGoal>) => goalLine(goal(over), today, money)

describe('goalLine', () => {
  it('says how much a month makes the date', () => {
    expect(line({ targetDate: '2027-03-31' })).toEqual({ text: '₱10000 a month', tone: 'quiet' })
  })

  // "₱30,000 a month" with 8 days to go is not a rate, it is the whole of it.
  it('says how much by which day once under a month is left', () => {
    expect(line({ targetDate: '2026-12-31' }).text).toBe('₱30000 by Dec 31')
    expect(line({ targetDate: '2027-01-04' }).text).toBe('₱30000 by Jan 4')
  })

  it('says so when the date has gone, or there is none', () => {
    expect(line({ targetDate: '2026-11-13' })).toEqual({ text: 'Past its date', tone: 'late' })
    expect(line()).toEqual({ text: 'No date set', tone: 'quiet' })
  })

  it('puts a goal that can never move above how fast it should', () => {
    expect(line({ linkedCount: 0, targetDate: '2027-03-31' })).toEqual({ text: 'No account attached', tone: 'warn' })
  })

  it('asks nothing of one that is reached or put away', () => {
    expect(line({ complete: true, saved: 80000, targetDate: '2026-11-13' }).text).toBe('Reached')
    expect(line({ archived: true, targetDate: '2027-03-31' }).text).toBe('Archived')
  })
})
