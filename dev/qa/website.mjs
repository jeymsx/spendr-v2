// The website: the features page's saving, Ask Spendr and trips sections, the
// home page's What's new and FAQ, at a phone and a desktop width, both themes.
import { readFileSync } from 'node:fs'

import { session, sleep } from './harness.mjs'

const VERSION = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version

const BASE = `http://localhost:${process.env.SITE_PORT ?? 4325}`
for (const [label, w, h, mobile] of [
  ['phone', 390, 844, true],
  ['desk', 1440, 900, false],
]) {
  for (const theme of ['light', 'dark']) {
    const s = await session()
    await s.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile })
    await s.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: theme },
        { name: 'prefers-reduced-motion', value: 'reduce' },
      ],
    })
    await s.goto(BASE + '/features', 2500)
    // Everything below the fold drawn now, for the shot (content-visibility).
    await s.evaluate(
      `document.querySelectorAll('*').forEach(e => { if (getComputedStyle(e).contentVisibility === 'auto') e.style.contentVisibility = 'visible' })`,
    )
    const y = await s.evaluate(
      `(() => { const el = document.getElementById('debts'); return el ? el.getBoundingClientRect().top + window.scrollY - 20 : -1 })()`,
    )
    s.check(`${label} ${theme}: the saving section is on the features page`, y > 0, String(y))
    await s.evaluate(`window.scrollTo(0, ${y})`)
    await sleep(900)
    await s.shot(`site-features-${label}-${theme}.png`)
    const text = await s.evaluate(`document.getElementById('debts')?.innerText ?? ''`)
    s.check(
      `${label} ${theme}: it has the wishlist`,
      /A wishlist that makes you wait/.test(text) && /Paste a shop link/.test(text),
    )
    const imgs = await s.evaluate(
      `[...document.querySelectorAll('#debts img')].map(i => i.complete && i.naturalWidth > 0)`,
    )
    s.check(`${label} ${theme}: its screens load`, imgs.length > 0 && imgs.every(Boolean), JSON.stringify(imgs))
    for (const [id, words] of [
      ['ask', /Can I buy this\?/],
      ['trips', /Trips with a budget/],
    ]) {
      await s.evaluate(
        `window.scrollTo(0, document.getElementById('${id}').getBoundingClientRect().top + window.scrollY - 20)`,
      )
      await sleep(700)
      await s.shot(`site-${id}-${label}-${theme}.png`)
      s.check(
        `${label} ${theme}: the ${id} section`,
        words.test(await s.evaluate(`document.getElementById('${id}').innerText`)),
      )
      const shots = await s.evaluate(
        `[...document.querySelectorAll('#${id} img')].map(i => i.complete && i.naturalWidth > 0)`,
      )
      s.check(`${label} ${theme}: its screen loads`, shots.length > 0 && shots.every(Boolean), JSON.stringify(shots))
    }
    s.check(
      `${label} ${theme}: nothing sticks out sideways`,
      await s.evaluate('document.documentElement.scrollWidth <= innerWidth'),
    )
    await s.goto(BASE + '/', 2500)
    const home = await s.evaluate('document.body.textContent')
    s.check(
      `${label} ${theme}: home has this version in What's new, and the FAQ`,
      home.includes(`Version ${VERSION}`) && /Does it use AI\?/.test(home),
    )
    const errors = s.consoleLog.filter(l => l.type === 'error' || l.type === 'exception')
    s.check(`${label} ${theme}: no errors`, errors.length === 0, JSON.stringify(errors.slice(0, 2)))
    await s.close()
  }
}
process.exit()
