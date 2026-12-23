import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { onAccent } from '@/shared/providers/ThemeContext'

import { liveAccent } from './accentTheme'
import { DEFAULT_ACCENT, GRAPHITE_ACCENT } from './tones'

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

describe('Graphite', () => {
  it('is near-black by day and a soft white at night', () => {
    expect(liveAccent(GRAPHITE_ACCENT, 'light')).toBe('#262626')
    expect(liveAccent(GRAPHITE_ACCENT, 'dark')).toBe('#e5e5e5')
  })

  it('leaves every other accent as it was picked', () => {
    expect(liveAccent(DEFAULT_ACCENT, 'light')).toBe(DEFAULT_ACCENT)
    expect(liveAccent(DEFAULT_ACCENT, 'dark')).toBe(DEFAULT_ACCENT)
  })

  it('has words you can read on it in both', () => {
    expect(onAccent(rgb(liveAccent(GRAPHITE_ACCENT, 'light')))).toBe('#ffffff')
    expect(onAccent(rgb(liveAccent(GRAPHITE_ACCENT, 'dark')))).toBe('#171717')
  })

  // The page is painted before any of this code runs, from a copy of the two in index.html.
  it('is painted the same before the app has loaded', () => {
    const boot = readFileSync('index.html', 'utf8').toLowerCase()
    for (const c of [GRAPHITE_ACCENT, '#262626', '#e5e5e5']) expect(boot).toContain(c)
  })
})
