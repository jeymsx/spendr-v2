import { describe, expect, it } from 'vitest'

import { isAway, trailsHold, wordsFor } from './talk'

import type { Hold } from './talk'

const hold: Hold = { down: true, upAt: 0, fromX: 190, fromY: 780, x: 196, y: 785 }

describe('what the screen says', () => {
  it('how to finish, by how it was started', () => {
    expect(wordsFor({ at: 'listening', by: 'hold', away: false }, 20)).toEqual([
      'I’m listening',
      'Let go when you’re done',
    ])
    expect(wordsFor({ at: 'listening', by: 'tap', away: false }, 20)).toEqual(['I’m listening', 'Tap when you’re done'])
  })

  it('the last seconds, and one of them is not "1 seconds"', () => {
    const at = (left: number) => wordsFor({ at: 'listening', by: 'hold', away: false }, left)[1]
    expect([11, 10, 1].map(at)).toEqual(['Let go when you’re done', '10 seconds left', '1 second left'])
  })

  it('that the time ran out, over what it caught', () => {
    expect(wordsFor({ at: 'heard', words: 'grab 250', full: true }, 0)).toEqual(['That’s 30 seconds', 'grab 250'])
  })

  it('that it is waiting for a yes to the microphone, only when it is', () => {
    expect(wordsFor({ at: 'starting', by: 'hold', prompt: true }, 30)[0]).toBe('Allow the microphone')
    expect(wordsFor({ at: 'starting', by: 'hold', prompt: false }, 30)[1]).toBe('Keep holding to talk')
  })
})

describe('the finger on the +', () => {
  it('shifts while somebody talks, and that is not sliding away', () => {
    expect(isAway(hold, 215, 740)).toBe(false)
    expect(isAway(hold, 190, 680)).toBe(true)
    expect(isAway(hold, 60, 780)).toBe(true)
  })

  it('leaves a click behind it that is nobody’s', () => {
    expect(trailsHold(hold, 5000)).toBe(true)
    expect(trailsHold({ ...hold, down: false, upAt: 5000 }, 5015)).toBe(true)
    expect(trailsHold({ ...hold, down: false, upAt: 5000 }, 6000)).toBe(false)
    expect(trailsHold(null)).toBe(false)
  })
})
