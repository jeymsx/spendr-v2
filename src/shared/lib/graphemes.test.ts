import { describe, expect, it } from 'vitest'

import { firstLetter } from './graphemes'

describe('firstLetter', () => {
  it('is the first letter of the name, as a capital', () => {
    expect(firstLetter('dana')).toBe('D')
    expect(firstLetter('  Ólafur ')).toBe('Ó')
    expect(firstLetter('王秀英')).toBe('王')
  })
  it('keeps an emoji whole', () => {
    expect(firstLetter('🦊 Fox')).toBe('🦊')
    expect(firstLetter('👩🏽‍💻 Priya')).toBe('👩🏽‍💻')
  })
  it('has a letter for nobody', () => {
    expect(firstLetter('  ')).toBe('S')
    expect(firstLetter(null)).toBe('S')
  })
})
