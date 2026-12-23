import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { COMPONENTS, DESKTOP_COMPONENTS, PHONE_COMPONENTS } from './components'
import { dsPage } from './dsPages'

const UI = 'src/shared/ui'
const PAGES = 'src/features/designSystem/components'

/** The component files in a folder: capitalised, and not a test. */
const partsIn = (dir: string) =>
  readdirSync(dir)
    .filter(f => /^[A-Z]\w*\.tsx$/.test(f))
    .map(f => f.replace('.tsx', ''))
    .sort()

/** Everything the pages import. */
const drawn = readdirSync(PAGES)
  .filter(f => f.endsWith('.tsx'))
  .map(f => readFileSync(join(PAGES, f), 'utf8'))
  .join('\n')

describe('the design system knows every shared component', () => {
  it('lists each file in shared/ui, and nothing that is gone', () => {
    expect(PHONE_COMPONENTS.map(c => c.name).sort()).toEqual(partsIn(UI))
  })

  it('lists each file in shared/ui/desktop, and nothing that is gone', () => {
    expect(DESKTOP_COMPONENTS.map(c => c.name).sort()).toEqual(partsIn(join(UI, 'desktop')))
  })

  it.each(COMPONENTS.filter(c => c.page).map(c => [c.name, c] as const))('draws %s on the page it names', (_, c) => {
    expect(dsPage(c.page)).not.toBeNull()
    const from = DESKTOP_COMPONENTS.includes(c) ? `@/shared/ui/desktop/${c.name}` : `@/shared/ui/${c.name}`
    expect(drawn, `${c.name} is listed on "${c.page}" but no page imports it`).toContain(`'${from}'`)
  })

  it('says why, for one with nothing to draw', () => {
    for (const c of COMPONENTS) expect(Boolean(c.page) !== Boolean(c.unseen), c.name).toBe(true)
  })
})
