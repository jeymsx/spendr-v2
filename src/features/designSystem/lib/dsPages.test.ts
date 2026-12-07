import { describe, expect, it } from 'vitest'

import config from '../../../../tailwind.config.js'

import { DS_PAGES, TYPE_STEPS, dsPage } from './dsPages'

describe('design system pages', () => {
  it('lists every page once', () => {
    const slugs = DS_PAGES.map(p => p.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('finds a page by slug, and nothing for an unknown one', () => {
    expect(dsPage('motion')?.title).toBe('Motion')
    expect(dsPage('nope')).toBeNull()
    expect(dsPage(undefined)).toBeNull()
  })

  // The type page draws TYPE_STEPS; the config is what the app can use.
  it('shows exactly the text sizes tailwind.config.js names', () => {
    const named = Object.keys(config.theme!.extend!.fontSize!)
      .map(Number)
      .sort((a, b) => a - b)
    expect(TYPE_STEPS).toEqual(named)
  })
})
