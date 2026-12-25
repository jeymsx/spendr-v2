// A new version put out while Spendr is open (src/app/appUpdate.ts): it comes
// in by itself, once, and never over something half done.
//
//   npm run build && node dev/qa/app-update.mjs
//   DIST=<folder>      a build somewhere other than dist/
//
// The "new versions" are the same build with a mark in its page, and the mark
// in the worker's list of files, which is all a browser goes by.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { ROOT, session, sleep } from './harness.mjs'
import { seedIdb } from './seed.mjs'
import { serveBuild } from './serve.mjs'

const DIST = process.env.DIST ?? join(ROOT, 'dist')
const made = mkdtempSync(join(tmpdir(), 'spendr-update-'))

/** The build again, as version `n`. */
function version(/** @type {number} */ n) {
  const to = join(made, `v${n}`)
  cpSync(DIST, to, { recursive: true })
  const page = join(to, 'index.html')
  writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', `<meta name="qa-version" content="${n}"></head>`))
  const worker = join(to, 'sw.js')
  const was = readFileSync(worker, 'utf8')
  const now = was.replace(/(url:"index\.html",revision:")[^"]+/, `$1qa${n}`)
  if (now === was) throw new Error('index.html is not in the worker’s list')
  writeFileSync(worker, now)
  return to
}

const { url, stop, deploy } = await serveBuild(DIST)
const s = await session()
await s.send('Emulation.setFocusEmulationEnabled', { enabled: true })
await s.goto(url + '/', 2500)
await s.evaluate(seedIdb())
await s.evaluate(`localStorage.setItem('spendr-view-mode', 'mobile')`)
await s.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `localStorage.setItem('qa-loads', Number(localStorage.getItem('qa-loads') ?? 0) + 1)`,
})

const shown = () => s.evaluate(`document.querySelector('meta[name="qa-version"]')?.content ?? '1'`)
const loads = () => s.evaluate(`Number(localStorage.getItem('qa-loads'))`)
const isShown = (/** @type {number} */ n) => `document.querySelector('meta[name="qa-version"]')?.content === '${n}'`
const ready = `navigator.serviceWorker.getRegistration().then(r => !!r?.waiting)`
/** The rest between two switches, over. */
const rested = () => s.evaluate(`sessionStorage.removeItem('spendr-switched')`)
const touch = async () => {
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 196, y: 6 }] })
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
/** Off to another app and back. */
const away = async () => {
  const turn = (/** @type {string} */ to) =>
    s.evaluate(`Object.defineProperty(document, 'visibilityState', { value: '${to}', configurable: true });
      Object.defineProperty(document, 'hidden', { value: ${to === 'hidden'}, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'))`)
  await turn('hidden')
  await sleep(300)
  await turn('visible')
}
const walkTo = (/** @type {string} */ path) =>
  s.evaluate(`history.pushState({}, '', '${path}'); dispatchEvent(new PopStateEvent('popstate'))`)

try {
  await s.goto(url + '/', 4000)
  s.check('the first visit loads once', (await loads()) === 1, `${await loads()} loads`)
  await s.until(`!!navigator.serviceWorker.controller`, 8000)

  // Put out while closed, then opened.
  deploy(version(2))
  let before = await loads()
  await s.goto(url + '/', 300)
  s.check('opened, a new version comes in by itself', await s.until(isShown(2), 10_000), `version ${await shown()}`)
  await sleep(4000)
  s.check('…with one extra load, and no more', (await loads()) === before + 2, `${(await loads()) - before} loads`)
  s.check(
    '…on the same page, drawn',
    await s.evaluate(`location.pathname === '/' && !!document.querySelector('.app-nav')`),
  )

  // Put out while it is being used.
  await rested()
  await s.goto(url + '/', 1500)
  await touch()
  deploy(version(3))
  before = await loads()
  await s.evaluate(`navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => 1)`)
  await s.until(ready, 10_000)
  await sleep(3000)
  s.check('in use, it waits', (await shown()) === '2' && (await loads()) === before, `version ${await shown()}`)

  // A half-written expense.
  await walkTo('/expense')
  await sleep(1500)
  await away()
  await sleep(2000)
  s.check('back to a form, it waits', (await shown()) === '2' && (await loads()) === before)

  // A menu open on Home. Touched first, as anyone leaving the form would.
  await touch()
  await walkTo('/')
  if (!(await s.until(`!!document.querySelector('.app-nav button')`, 8000)))
    throw new Error('Home did not come back: ' + (await s.evaluate('location.pathname')))
  await sleep(600)
  await s.evaluate(`document.querySelector('.app-nav button').click()`)
  await sleep(700)
  const menu = await s.evaluate(`!!document.querySelector('[role="menu"], [role="dialog"]')`)
  await away()
  await sleep(2000)
  s.check('back to an open menu, it waits', menu && (await loads()) === before, menu ? '' : 'the menu did not open')
  await s.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`)
  await sleep(800)

  // Nothing in the way.
  await touch()
  await away()
  s.check('back to Home, it comes in by itself', await s.until(isShown(3), 10_000), `version ${await shown()}`)
  await sleep(3000)
  s.check('…with one load', (await loads()) === before + 1, `${(await loads()) - before} loads`)
  s.check('the entries are still there', await s.evaluate(`document.body.innerText.length > 200`))

  // Nothing new.
  before = await loads()
  await rested()
  await away()
  await sleep(3000)
  s.check('nothing new, nothing loads', (await loads()) === before)

  // The site gone.
  stop()
  await s.send('Network.setCacheDisabled', { cacheDisabled: true })
  await s.goto(url + '/', 3000)
  s.check('no connection, it still opens', await s.evaluate(`!!document.querySelector('.app-nav')`))

  const broke = s.consoleLog.filter((/** @type {any} */ l) => l.type === 'exception')
  s.check('no errors', broke.length === 0, broke.map((/** @type {any} */ l) => l.text.slice(0, 160)).join('; '))
} finally {
  await s.close()
  stop()
  rmSync(made, { recursive: true, force: true })
}
process.exit(process.exitCode ?? 0)
