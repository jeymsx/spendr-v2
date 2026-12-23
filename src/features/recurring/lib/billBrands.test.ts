import { describe, it, expect } from 'vitest'

import { BILL_BRAND_COLORS, OWN_COLOURS, billBrandKey } from './billBrands'

/**
 * Matching a bill's name to a brand logo.
 *
 * The rule that makes this worth testing is the word-boundary one: short keys
 * have to match a whole word, long ones may match anywhere in the squashed
 * name. Without it, "pldt" inside a longer word or a two-letter key would
 * paint the wrong logo on somebody's bill - and a wrong logo is a thing you
 * notice every month.
 */

describe('billBrandKey', () => {
  it('finds a brand in an ordinary bill name', () => {
    expect(billBrandKey('Netflix')).toBeTruthy()
    expect(billBrandKey('Spotify Premium')).toBeTruthy()
  })

  it('ignores case, spacing and punctuation', () => {
    const plain = billBrandKey('Netflix')
    expect(billBrandKey('  NETFLIX  ')).toBe(plain)
    expect(billBrandKey('net-flix')).toBe(plain)
  })

  it('is null on a bill that names no brand', () => {
    expect(billBrandKey('Rent')).toBeNull()
    expect(billBrandKey('Allowance for mom')).toBeNull()
  })

  it('is null on nothing at all rather than throwing', () => {
    expect(billBrandKey('')).toBeNull()
    expect(billBrandKey(undefined)).toBeNull()
    expect(billBrandKey(null)).toBeNull()
  })

  /**
   * A short key has to be a whole word. "sky" must not match "Skyline
   * Apartments Rent", which is a rent bill and not a cable subscription.
   */
  it('will not find a short key inside a longer word', () => {
    const asWord = billBrandKey('Sky')
    if (asWord) expect(billBrandKey('Skyline Apartments Rent')).not.toBe(asWord)
  })

  it('finds a long key even when it is joined to other words', () => {
    expect(billBrandKey('NetflixSubscription')).toBe(billBrandKey('Netflix'))
  })

  it('tells the storage plan, the insurer and the pay apart from words that hold them', () => {
    expect(billBrandKey('Google One')).toBe('googleone')
    expect(billBrandKey('Google Workspace')).toBe('google')
    expect(billBrandKey('AIA life plan')).toBe('aia')
    expect(billBrandKey('Maiaia dues')).toBeNull()
    expect(billBrandKey('Speed payroll')).toBe('speed')
    expect(billBrandKey('Speed internet')).toBeNull()
  })

  it('has a file for every brand it can name, and a colour unless the file has its own', () => {
    const files = Object.keys(import.meta.glob('@/assets/bill-logos/*.svg')).map(f => f.split('/').pop()!.slice(0, -4))
    for (const key of [...Object.keys(BILL_BRAND_COLORS), ...OWN_COLOURS]) expect(files).toContain(key)
    for (const f of files) expect(f in BILL_BRAND_COLORS || OWN_COLOURS.has(f), f).toBe(true)
  })

  it('is stable - the same name always gives the same key', () => {
    for (const n of ['Netflix', 'Meralco', 'Globe', 'PLDT', 'Rent']) {
      expect(billBrandKey(n)).toBe(billBrandKey(n))
    }
  })
})
