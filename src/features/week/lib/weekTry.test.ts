import { describe, expect, it } from 'vitest'

import { KEEP_TRIES, readTries, withTry } from './weekTry'

import type { WeekTry } from './weekTry'

const answer = (week: string, over: Partial<WeekTry> = {}): WeekTry => ({
  week,
  category: 'Shopping',
  limit: 1200,
  currency: 'PHP',
  answer: 'yes',
  ...over,
})

describe('what was tried', () => {
  it('keeps one answer a week, the last one given', () => {
    const list = withTry(withTry([], answer('2026-12-14')), answer('2026-12-21'))
    const changed = withTry(list, answer('2026-12-21', { answer: 'no' }))
    expect(changed.map(t => [t.week, t.answer])).toEqual([
      ['2026-12-14', 'yes'],
      ['2026-12-21', 'no'],
    ])
    expect(list).toHaveLength(2)
  })

  it('lets the oldest go', () => {
    let list: WeekTry[] = []
    for (let i = 0; i < KEEP_TRIES + 3; i++) list = withTry(list, answer(`week ${i}`))
    expect(list).toHaveLength(KEEP_TRIES)
    expect(list[0].week).toBe('week 3')
  })

  it('reads back only what it could have written', () => {
    expect(readTries(null)).toEqual([])
    expect(readTries({ week: '2026-12-14' })).toEqual([])
    const good = answer('2026-12-14')
    expect(readTries([good, null, 'x', { ...good, limit: 'a lot' }, { ...good, answer: 'maybe' }])).toEqual([good])
  })
})
