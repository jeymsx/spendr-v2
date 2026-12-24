import { describe, expect, it } from 'vitest'

import { plural } from './plural'

describe('plural', () => {
  it('says one thing as one', () => {
    expect(plural(1, 'account')).toBe('1 account')
    expect(plural(1, 'entry', 'entries')).toBe('1 entry')
  })
  it('says none and many as many', () => {
    expect(plural(0, 'account')).toBe('0 accounts')
    expect(plural(2, 'entry', 'entries')).toBe('2 entries')
    expect(plural(1204, 'transaction')).toBe('1,204 transactions')
  })
})
