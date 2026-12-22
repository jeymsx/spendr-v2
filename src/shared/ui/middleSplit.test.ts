import { describe, expect, it } from 'vitest'

import { middleSplit } from './middleSplit'

describe('middleSplit', () => {
  it('keeps the last words of a long name', () => {
    expect(middleSplit('Meralco electricity for the apartment, 2nd floor')).toEqual({
      head: 'Meralco electricity for the apartment, ',
      tail: '2nd floor',
    })
    expect(middleSplit('Condominium association dues').tail).toBe('dues')
  })

  it('cuts inside a word when the last one is long', () => {
    expect(middleSplit('Subscription to InternationalNewspaper').tail).toBe('nalNewspaper')
  })

  it('leaves a short name whole', () => {
    expect(middleSplit('Netflix')).toEqual({ head: 'Netflix', tail: '' })
    expect(middleSplit('Condominium dues 123')).toEqual({ head: 'Condominium dues 123', tail: '' })
  })

  it('never loses a character', () => {
    const name = 'PLDT Home Fibr Unli All 2099 with Netflix'
    const { head, tail } = middleSplit(name)
    expect(head + tail).toBe(name)
  })

  it('does not cut an emoji in half', () => {
    expect(middleSplit('Birthday fund for the family👩🏽‍💻👩🏽‍💻', 1).tail).toBe('👩🏽‍💻')
  })
})
