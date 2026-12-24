// The app open on its made-up ledger (seed.mjs), for a check that wants a
// certain width, theme and style. Not a check itself.
//
// Signed in unless told not to, with the stand-in's fake session. A check that
// uses it says 'sb-localhost-auth-token' somewhere, so that run.mjs gives it
// the stand-in to itself.
import { session, sleep, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'

export const STANDIN = process.env.STANDIN_URL ?? 'http://localhost:54321'

const SESSION = JSON.stringify({
  access_token: 'tokA',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'refreshA',
  user: {
    id: 'u1',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'test@example.com',
    app_metadata: {},
    user_metadata: { full_name: 'Test User' },
    created_at: '2026-01-01T00:00:00Z',
  },
})

/** The six ways a screen is looked at: phone and computer, light, dark, and Lights out (the Clean style in dark). */
export const LOOKS = [
  { name: 'phone-light', web: false, theme: 'light', style: 'vivid' },
  { name: 'phone-dark', web: false, theme: 'dark', style: 'vivid' },
  { name: 'phone-out', web: false, theme: 'dark', style: 'flat' },
  { name: 'web-light', web: true, theme: 'light', style: 'vivid' },
  { name: 'web-dark', web: true, theme: 'dark', style: 'vivid' },
  { name: 'web-out', web: true, theme: 'dark', style: 'flat' },
]

/** Puts a look on: its width, theme and style. The next page load draws it. */
export async function wear(/** @type {any} */ s, { web, theme, style }) {
  await s.send('Emulation.setDeviceMetricsOverride', {
    width: web ? 1440 : 393,
    height: web ? 900 : 851,
    deviceScaleFactor: 1,
    mobile: !web,
  })
  await s.send('Emulation.setTouchEmulationEnabled', { enabled: !web, ...(web ? {} : { maxTouchPoints: 5 }) })
  await s.evaluate(
    `localStorage.setItem('spendr-view-mode', '${web ? 'desktop' : 'mobile'}'); localStorage.setItem('spendr-theme', '${theme}'); localStorage.setItem('spendr-style', '${style}')`,
  )
}

export async function seeded({ look = LOOKS[0], signedIn = true, extraArgs = /** @type {string[]} */ ([]) } = {}) {
  await fetch(`${STANDIN}/__reset`, { method: 'POST' }).catch(() => {})
  const s = await session({ extraArgs })
  await s.send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await s.goto(APP + '/', 3000)
  await s.evaluate(seedIdb())
  await wear(s, look)
  if (signedIn) await s.evaluate(`localStorage.setItem('sb-localhost-auth-token', ${JSON.stringify(SESSION)})`)
  await s.goto(APP + '/', 3000)
  const merge = `[...document.querySelectorAll('button')].find(b => /Move them to my account|Keep both/.test(b.textContent))`
  if (signedIn && (await s.until(merge, 8000))) {
    await s.evaluate(`${merge}.click()`)
    await sleep(4000)
  }
  return s
}

/** The app's own database, from the page: \`body\` is an async function's body, with \`db\` in reach. */
export const inDb = (/** @type {any} */ s, /** @type {string} */ body) =>
  s.evaluate(`(async () => { const { default: db } = await import('/src/db/db.ts'); ${body} })()`)

/** What the pretend model is asked and answers (standin/ai.mjs). */
export const ai = async (/** @type {object} */ change) =>
  (await fetch(`${STANDIN}/__ai`, change ? { method: 'POST', body: JSON.stringify(change) } : undefined)).json()
