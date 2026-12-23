import { describe, it, expect } from 'vitest'

import { personLine, standing, whatFor } from './personLine'

import type { Debt } from '@/types'

const now = new Date(2026, 11, 23, 9)
const debt = (over: Partial<Debt> = {}): Debt =>
  ({
    contact: 'Ben',
    amount: 500,
    amountPaid: 0,
    type: 'i_owe',
    createdAt: new Date(2026, 11, 11).toISOString(),
    ...over,
  }) as Debt
const line = (...rows: Debt[]) => personLine({ rows }, now)

describe('whatFor', () => {
  it('is the note, or the name an older row kept it in', () => {
    expect(whatFor(debt({ notes: 'Pizza', name: 'Ben' }))).toBe('Pizza')
    expect(whatFor(debt({ name: 'Concert ticket' }))).toBe('Concert ticket')
  })

  it('is nothing when all there is is the person again', () => {
    expect(whatFor(debt({ name: 'Ben' }))).toBeNull()
    expect(whatFor(debt({ name: ' ben ' }))).toBeNull()
    expect(whatFor(debt())).toBeNull()
  })
})

describe('personLine', () => {
  it('says what one debt is for and when it is due', () => {
    expect(line(debt({ notes: 'Concert ticket', dueDate: '2026-12-28' }))).toEqual({
      what: 'Concert ticket',
      due: 'Due Dec 28',
      tone: 'soon',
    })
    expect(line(debt({ notes: 'Pizza', dueDate: '2026-12-14' }))).toMatchObject({ due: '9 days overdue', tone: 'late' })
    expect(line(debt({ notes: 'Pizza', dueDate: '2027-01-12' }))).toMatchObject({ due: 'Due Jan 12', tone: 'calm' })
  })

  it('says since when, for one with no note and no date', () => {
    expect(line(debt())).toEqual({ what: 'Since Dec 11', due: null, tone: 'calm' })
    expect(line(debt({ createdAt: now.toISOString() })).what).toBe('Since today')
  })

  it('counts several, with the date that comes first', () => {
    const later = debt({ dueDate: '2027-01-22' })
    expect(line(later, debt({ dueDate: '2027-01-12' }), debt())).toEqual({
      what: '3 debts',
      due: 'Next due Jan 12',
      tone: 'calm',
    })
  })

  // "8 days overdue" beside "2 debts" would read as both of them.
  it('counts the late ones among several', () => {
    expect(line(debt({ dueDate: '2026-12-15' }), debt({ dueDate: '2027-01-12' }))).toEqual({
      what: '2 debts',
      due: '1 overdue',
      tone: 'late',
    })
  })

  it('leaves out what is settled', () => {
    const paid = debt({ notes: 'Lunch', amountPaid: 500, dueDate: '2026-12-01' })
    expect(line(paid, debt({ notes: 'Pizza' }))).toEqual({ what: 'Pizza', due: null, tone: 'calm' })
  })
})

describe('standing', () => {
  const p = (label: string, net: number) => ({ label, net })

  it('says which way it goes in words', () => {
    expect(standing(-3200, [p('Ben', -4200), p('Ana', 1000)])).toEqual({
      label: 'You owe overall',
      sub: 'Across 2 people',
    })
    expect(standing(1000, [p('Ana', 1000), p('Jo', 0)])).toEqual({ label: 'Owed to you overall', sub: 'With Ana' })
  })

  it('is all square only when nobody owes anybody', () => {
    expect(standing(0, [p('Ana', 0)])).toEqual({ label: 'Overall', sub: 'All square' })
    expect(standing(0, [p('Ana', 500), p('Ben', -500)])).toEqual({ label: 'Overall', sub: 'Across 2 people' })
  })
})
