import { describe, it, expect } from 'vitest'

import { dayLines, namesOf, newestLines } from './dayLines'

import type { NotificationRow } from '@/types'

const row = (id: string, kind: string, title: string): NotificationRow => ({
  id,
  kind,
  title,
  body: '',
  at: '2026-12-23T09:00:00.000Z',
  url: `/${kind}`,
  read: 0,
})
const badge = (name: string) => row(`badge:${name}`, 'badge', `New badge: ${name}`)
const milestone = (name: string) => row(`badge:${name}`, 'milestone', `Milestone: ${name}`)
const bill = row('bill:gym', 'bill-overdue', 'Gym is overdue')

describe('dayLines', () => {
  it('leaves a day with one badge as it is', () => {
    expect(dayLines([bill, badge('Comma club')]).map(n => [n.title, n.ids])).toEqual([
      ['Gym is overdue', ['bill:gym']],
      ['New badge: Comma club', ['badge:Comma club']],
    ])
  })

  it('puts two or more on one line, where the newest was, standing for them all', () => {
    const lines = dayLines([badge('A'), bill, milestone('B'), badge('C')])
    expect(lines.map(n => n.title)).toEqual(['3 badges and milestones', 'Gym is overdue'])
    expect(lines[0]).toMatchObject({
      body: 'A, B and C',
      ids: ['badge:A', 'badge:B', 'badge:C'],
      url: '/achievements?tab=badges',
    })
  })

  it('names them for what they are when they are all one kind', () => {
    expect(dayLines([badge('A'), badge('B')])[0].title).toBe('2 new badges')
    expect(dayLines([milestone('A'), milestone('B')])[0]).toMatchObject({
      title: '2 milestones reached',
      url: '/achievements?tab=milestones',
    })
  })

  // A new badge must not remount the line, or its unread dot blinks.
  it('keeps the same line as the day brings more', () => {
    const before = dayLines([badge('B'), badge('A')])[0].id
    expect(dayLines([badge('C'), badge('B'), badge('A')])[0].id).toBe(before)
  })
})

describe('newestLines', () => {
  const days = [
    { heading: 'Today', items: [badge('A'), badge('B'), bill] },
    { heading: 'Yesterday', items: [bill, bill] },
    { heading: 'Monday', items: [bill] },
  ]
  const shape = (most: number) => newestLines(days, most).map(g => [g.heading, g.lines.length])

  it('fills up to so many lines, counting a day of badges as one', () => {
    expect(shape(3)).toEqual([
      ['Today', 2],
      ['Yesterday', 1],
    ])
  })

  it('leaves out a day there was no room for, and shows them all when there is', () => {
    expect(shape(2)).toEqual([['Today', 2]])
    expect(shape(12)).toEqual([
      ['Today', 2],
      ['Yesterday', 2],
      ['Monday', 1],
    ])
  })
})

describe('namesOf', () => {
  it('names up to three, then two and how many more', () => {
    expect(namesOf(['A'])).toBe('A')
    expect(namesOf(['A', 'B'])).toBe('A and B')
    expect(namesOf(['A', 'B', 'C'])).toBe('A, B and C')
    expect(namesOf(['A', 'B', 'C', 'D'])).toBe('A, B and 2 more')
  })
})
