import { describe, it, expect } from 'vitest'
import { contrastRatio, parseHex } from '../../../lib/color'
import { YEAR_TONES, yearBackground } from './yearTheme'

const WHITE = [255, 255, 255]

describe('the year’s colours', () => {
  it('give white text 4.5:1 on every slide’s base', () => {
    for (const [id, t] of Object.entries(YEAR_TONES)) {
      const ratio = contrastRatio(/** @type {number[]} */ (parseHex(t.base)), WHITE)
      expect(ratio, id).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('give a white button’s ink 4.5:1 too', () => {
    for (const [id, t] of Object.entries(YEAR_TONES)) {
      expect(contrastRatio(/** @type {number[]} */ (parseHex(t.ink)), WHITE), id).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('are one gradient each, with no image in them', () => {
    const bg = yearBackground(YEAR_TONES.intro)
    expect(bg).toContain('radial-gradient')
    expect(bg).not.toContain('url(')
  })
})
