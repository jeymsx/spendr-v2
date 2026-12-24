import { describe, expect, it } from 'vitest'

import { lettersOf, misspells, spellingOf, wordsOf } from './names'

const slip = (rare: string, usual: string) => misspells(wordsOf(rare), wordsOf(usual))

describe('the same letters', () => {
  it('sees past capitals, spaces and dashes', () => {
    expect(lettersOf('GRAB')).toBe(lettersOf('Grab'))
    expect(lettersOf('7-Eleven')).toBe(lettersOf('7 eleven'))
    expect(lettersOf("Mc Donald's")).toBe(lettersOf('mcdonalds'))
  })

  it('keeps numbers apart', () => {
    expect(lettersOf('Room 1 2')).not.toBe(lettersOf('Room 12'))
    expect(lettersOf('Load 100')).not.toBe(lettersOf('Load 200'))
    expect(lettersOf('Unit 1.5')).not.toBe(lettersOf('Unit 15'))
  })

  it('reads letters of any alphabet, and a name with none as itself', () => {
    expect(lettersOf('カフェ')).toBe('カフェ')
    expect(lettersOf('???')).toBe('???')
    expect(spellingOf('  Milk   tea\u200B ')).toBe('Milk tea')
  })
})

describe('a slip', () => {
  it('knows a double letter missed or added, and two the wrong way round', () => {
    expect(slip('Jolibee', 'Jollibee')).toBe('thumb')
    expect(slip('Jollibbee', 'Jollibee')).toBe('thumb')
    expect(slip('Strabucks', 'Starbucks')).toBe('thumb')
  })

  it('is less sure of one letter', () => {
    expect(slip('Spotfy', 'Spotify')).toBe('letter')
    expect(slip('Mercery Drug', 'Mercury Drug')).toBe('letter')
  })

  it.each([
    ['Shipping', 'Shopping'],
    ['Angelo', 'Angela'],
    ['Haircuts', 'Haircut'],
    ['Barking', 'Parking'],
    ['Diner', 'Dinner'],
    ['Bus 12', 'Bus 13'],
    ['Studio2go', 'Studio3go'],
    ['Jollibee', 'Jollibee Makati'],
    ['Jolibee Makti', 'Jollibee Makati'],
    ['Parking', 'Packing'],
  ])('%s is not %s', (a, b) => {
    expect(slip(a, b)).toBeNull()
  })
})
