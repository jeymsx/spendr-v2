import { existsSync, readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { LOOKS, NOT_PICTURED, SCREENS, screenOn, shotName } from './screens'

import type { ScreenOn } from './screens'

/** The paths a layout's router knows. A page inside another (settings, notes)
 *  is written there without its parent's, so it is put back. */
function routesOf(file: string) {
  let parent = ''
  return [...readFileSync(file, 'utf8').matchAll(/<Route\s+(?:key=\S+\s+)?path="([^"]+)"( element=\{<\w+ \/>\}>)?/g)]
    .map(([, path, open]) => {
      if (open) parent = path
      return path.startsWith('/') || path === '*' ? path : `${parent}/${path}`
    })
    .filter(path => !path.endsWith('*'))
}
const shape = (path: string) =>
  path
    .replace(/\?.*$/, '')
    .replace(/\{[^}]+\}/g, '*')
    .replace(/:\w+/g, '*')
const matches = (route: string, path: string) => {
  const r = shape(route).split('/')
  const p = shape(path).split('/')
  return r.length === p.length && r.every((part, i) => part === '*' || part === p[i])
}

const LAYOUTS: Array<[ScreenOn, string]> = [
  ['phone', 'src/app/phone/App.tsx'],
  ['web', 'src/app/desktop/WebApp.tsx'],
]

describe('every screen is in the design system', () => {
  it('names each once', () => {
    const slugs = SCREENS.map(s => s.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it.each(LAYOUTS)('has each page of the %s, or says why not', (_, file) => {
    const known = [...SCREENS.map(s => s.path), ...NOT_PICTURED]
    const missing = routesOf(file).filter(r => !known.some(p => matches(r, p) || shape(r) === shape(p)))
    expect(missing, 'add these to screens.ts, then run npm run gallery').toEqual([])
  })

  it('has a picture of each, in every look', () => {
    const missing = LAYOUTS.flatMap(([on]) =>
      SCREENS.filter(s => screenOn(s, on)).flatMap(s => LOOKS.map(l => shotName(s, on, l.key))),
    ).filter(name => !existsSync(`src/assets/gallery/${name}.webp`))
    expect(missing, 'npm run gallery takes them').toEqual([])
  })
})
