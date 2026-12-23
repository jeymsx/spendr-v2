import { describe, it, expect } from 'vitest'

import pkg from '../../../../package.json'

import { CHANGELOG } from './changelog'
import { APP_VERSION, RELEASE_DATE, RELEASE_NOTES, SMALL_FIXES } from './release'

/** [0, 6, 0] from '0.6.0'. */
const parts = (v: string) => v.split('.').map(Number)
/** Positive when a is newer. */
const cmp = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]
  return 0
}

describe('the version', () => {
  it('is package.json’s, everywhere', () => {
    expect(APP_VERSION).toBe(pkg.version)
    expect(CHANGELOG[0].version).toBe(APP_VERSION)
    expect(CHANGELOG[0].date).toBe(RELEASE_DATE)
  })

  it('tells What’s New and the changelog the same story', () => {
    expect(CHANGELOG[0].items.map(i => i.title)).toEqual(RELEASE_NOTES.map(n => n.title))
  })
})

describe('the changelog', () => {
  it('runs newest first, by version and by date', () => {
    for (let i = 1; i < CHANGELOG.length; i++) {
      expect(cmp(CHANGELOG[i - 1].version, CHANGELOG[i].version)).toBeGreaterThan(0)
      expect(CHANGELOG[i - 1].date >= CHANGELOG[i].date).toBe(true)
    }
  })

  /* The rules in docs/releasing.md: short enough to scan, so a release says a
     few plain things and folds the rest into one line. The beta's bigger
     releases have a little more room. */
  it('says a few short things per release', () => {
    const words = (s: string) => s.trim().split(/\s+/).length
    for (const r of CHANGELOG) {
      expect(r.items.length, r.version).toBeGreaterThan(0)
      const small = r.items.findIndex(i => i.title === SMALL_FIXES.title)
      if (small >= 0) expect(small, `${r.version}: small fixes come last`).toBe(r.items.length - 1)
      const named = r.items.filter(i => i.title !== SMALL_FIXES.title)
      expect(named.length, r.version).toBeLessThanOrEqual(r.version.startsWith('0.') ? 6 : 4)
      expect(new Set(named.map(i => i.title)).size, r.version).toBe(named.length)
      for (const { title, desc = '' } of named) {
        expect(words(title), title).toBeLessThanOrEqual(5)
        expect(words(desc), title).toBeLessThanOrEqual(16)
        // One sentence: a single full stop, at the end.
        expect(desc, title).toMatch(/^[^.]+(\.\d[^.]*)?\.$/)
        // The app's copy rule: no em dashes in anything a person reads.
        expect(`${title} ${desc}`, title).not.toMatch(/—/)
      }
    }
  })
})
