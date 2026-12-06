import { describe, it, expect } from 'vitest'
import { contrastRatio, parseHex } from '../../../lib/color'
import { YEAR_GROUND, YEAR_SLIDES, YEAR_TEXT, YEAR_THEMES, YEAR_TONES, yearBackground } from './yearTheme'

const rgb = (/** @type {string} */ hex) => /** @type {number[]} */ (parseHex(hex))

describe('the year’s colours', () => {
  it('give words 4.5:1 on the ground', () => {
    expect(contrastRatio(rgb(YEAR_TEXT), rgb(YEAR_GROUND))).toBeGreaterThanOrEqual(4.5)
  })

  it('give every slide’s tinted figures 4.5:1 on the ground', () => {
    for (const [id, t] of Object.entries(YEAR_TONES)) {
      expect(contrastRatio(rgb(t.tint), rgb(t.base)), id).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('give a white button’s ink 4.5:1', () => {
    for (const [id, t] of Object.entries(YEAR_TONES)) {
      expect(contrastRatio(rgb(t.ink), [255, 255, 255]), id).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('give ink 4.5:1 on every key colour, for a pill in the key', () => {
    for (const [name, t] of Object.entries(YEAR_THEMES)) {
      expect(contrastRatio(rgb(YEAR_GROUND), rgb(t.key)), name).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('give every field a ramp of eight colours', () => {
    for (const [name, t] of Object.entries(YEAR_THEMES)) {
      expect(t.ramp, name).toHaveLength(8)
      for (const c of t.ramp) expect(c, name).toMatch(/^#[0-9A-F]{6}$/i)
    }
  })

  it('never use one field shape on three slides in a row', () => {
    const kinds = Object.keys(YEAR_SLIDES).map(id => YEAR_SLIDES[id].field)
    for (let i = 2; i < kinds.length; i++) {
      expect(kinds[i] === kinds[i - 1] && kinds[i] === kinds[i - 2], `${i}`).toBe(false)
    }
  })

  it('are gradients over the ground, with no image in them', () => {
    const bg = yearBackground(YEAR_TONES.intro)
    expect(bg).toContain('radial-gradient')
    expect(bg).toContain(YEAR_GROUND)
    expect(bg).not.toContain('url(')
  })
})
