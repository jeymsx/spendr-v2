import { describe, expect, it } from 'vitest'

import { fitColumns } from './fitColumns'

const recurring = [
  { key: 'name' },
  { key: 'freq', width: 130, optional: true },
  { key: 'next', width: 200 },
  { key: 'acct', width: 170, optional: true },
  { key: 'amt', width: 140 },
  { key: 'act', width: 128 },
]
const keys = (room: number, selectable = false) => fitColumns(recurring, room, selectable).map(c => c.key)

describe('fitColumns', () => {
  it('shows every column when they fit', () => {
    expect(keys(1114)).toEqual(['name', 'freq', 'next', 'acct', 'amt', 'act'])
  })

  it('drops optional columns from the left, one at a time, as the room goes', () => {
    expect(keys(900)).toEqual(['name', 'next', 'acct', 'amt', 'act'])
    expect(keys(735)).toEqual(['name', 'next', 'amt', 'act'])
  })

  it("drops one marked 'last' after the others", () => {
    const cols = [
      { key: 'when', width: 100, optional: 'last' as const },
      { key: 'name' },
      { key: 'kept', width: 100, optional: true },
    ]
    expect(fitColumns(cols, 300).map(c => c.key)).toEqual(['when', 'name'])
    expect(fitColumns(cols, 250).map(c => c.key)).toEqual(['name'])
  })

  it('never drops a column that is not optional', () => {
    expect(keys(200)).toEqual(['name', 'next', 'amt', 'act'])
  })

  it('counts the checkbox column', () => {
    expect(keys(990)).toHaveLength(6)
    expect(keys(990, true)).toHaveLength(5)
  })

  it('reads a percentage as a share of the room', () => {
    const cols = [{ key: 'name' }, { key: 'used', width: '50%' }, { key: 'last', width: 100, optional: true }]
    expect(fitColumns(cols, 640).map(c => c.key)).toEqual(['name', 'used', 'last'])
    expect(fitColumns(cols, 560).map(c => c.key)).toEqual(['name', 'used'])
  })

  it('shows everything before the table has been measured', () => {
    expect(keys(0)).toHaveLength(6)
  })
})
