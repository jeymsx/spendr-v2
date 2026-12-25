import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

/* Only an installed app on an iPhone shows what this rule is for, so nothing
   else here would notice it going: the tab bar floating a status bar above the
   bottom of the screen. */
const css = readFileSync(fileURLToPath(new URL('./index.css', import.meta.url)), 'utf8').replace(/\r\n/g, '\n')
const RULE =
  /@supports \(-webkit-touch-callout: none\) \{\s*@media \(display-mode: standalone\), \(display-mode: fullscreen\) \{\s*html,\s*body \{\s*min-height: 100lvh;\s*\}\s*\}\s*\}/

describe('the installed app on an iPhone', () => {
  it('is as tall as the whole screen', () => {
    expect(css).toMatch(RULE)
  })

  it('says so after the height a browser tab gets, which it has to beat', () => {
    expect(css.search(RULE)).toBeGreaterThan(css.search(/\nbody \{[^}]*min-height: 100dvh;/))
    expect(css.search(RULE)).toBeGreaterThan(css.search(/\nhtml \{[^}]*min-height: 100dvh;/))
  })

  it('leaves a browser tab alone', () => {
    // Anywhere else, lvh would put the end of the page under Safari's toolbar.
    expect(css.replace(RULE, '')).not.toMatch(/100lvh/)
  })
})
