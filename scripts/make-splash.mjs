/**
 * The iPhone launch images (apple-touch-startup-image), light and dark.
 *
 * iOS shows one while an installed web app starts, and only if there is a
 * file for that exact screen size and orientation - otherwise a white screen,
 * which on a dark phone is a flash. Drawn here from the app icon on the page
 * colour index.html paints first (#f8fafc light, #0b0f14 dark), so the launch
 * image, the first paint and the in-app splash are the same picture.
 *
 *   node scripts/make-splash.mjs     (needs playwright-core and a Chromium:
 *                                     CHROME=<path to chrome> to choose one)
 *
 * Writes public/splash/<w>x<h>-<theme>.png and prints the <link> tags for
 * index.html. Run again when a new iPhone size ships or the icon changes.
 */
import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

/* global document */
import { chromium } from 'playwright-core'

// CSS width, height, pixel ratio: every portrait screen size in current iPhones.
export const SCREENS = [
  [440, 956, 3], // 16 Pro Max
  [402, 874, 3], // 16 Pro
  [430, 932, 3], // 16 Plus, 15 Plus, 15 Pro Max, 14 Pro Max
  [393, 852, 3], // 16, 15, 15 Pro, 14 Pro
  [428, 926, 3], // 14 Plus, 13 Pro Max, 12 Pro Max
  [390, 844, 3], // 14, 13, 13 Pro, 12, 12 Pro
  [375, 812, 3], // 13 mini, 12 mini, 11 Pro, XS, X
  [414, 896, 3], // 11 Pro Max, XS Max
  [414, 896, 2], // 11, XR
  [375, 667, 2], // SE (2nd and 3rd), 8
]
const THEMES = { light: '#f8fafc', dark: '#0b0f14' }

const icon = 'data:image/png;base64,' + readFileSync('public/icons/icon-512.png').toString('base64')
const out = 'public/splash'
mkdirSync(out, { recursive: true })
const chrome =
  process.env.CHROME ??
  join(
    process.env.USERPROFILE ?? process.env.HOME ?? '',
    'AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe',
  )
const browser = await chromium.launch({ executablePath: chrome })
const links = []
for (const [w, h, dpr] of SCREENS) {
  for (const [theme, bg] of Object.entries(THEMES)) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })
    // The same 88px icon, dead centre, as the in-app splash (index.html #boot-splash).
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${bg}">
      <img src="${icon}" style="width:88px;height:88px"></body>`)
    await page.waitForFunction(() => document.images[0]?.complete)
    const name = `${w * dpr}x${h * dpr}-${theme}.png`
    await page.screenshot({ path: join(out, name) })
    await page.close()
    links.push(
      `<link rel="apple-touch-startup-image" media="screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait) and (prefers-color-scheme: ${theme})" href="/splash/${name}" />`,
    )
  }
}
await browser.close()
console.log(links.join('\n'))
