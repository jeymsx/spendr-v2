import { describe, expect, it } from 'vitest'

import { pickLaunchNews } from './launchNews'

const at = (o: Partial<Parameters<typeof pickLaunchNews>[0]>) =>
  pickLaunchNews({ said: false, onHome: true, yearDue: false, notesDue: false, ...o })

describe('what Spendr says as it opens', () => {
  it('says the year is ready before what changed', () => {
    expect(at({ yearDue: true, notesDue: true })).toBe('year')
    expect(at({ notesDue: true })).toBe('whats-new')
    expect(at({})).toBeNull()
  })
  it('says one thing each time it opens', () => {
    expect(at({ said: true, yearDue: true, notesDue: true })).toBeNull()
  })
  it('keeps the year for Home', () => {
    expect(at({ onHome: false, yearDue: true })).toBeNull()
    expect(at({ onHome: false, yearDue: true, notesDue: true })).toBe('whats-new')
  })
  it('waits while it is still finding out', () => {
    expect(at({ yearDue: undefined, notesDue: true })).toBeNull()
    expect(at({ notesDue: undefined })).toBeNull()
  })
})
