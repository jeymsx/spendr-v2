// The pop-up that says the year's Wrapped is ready: once, on Home, from December 26 to January 14, before What's New
// and never with it; Later keeps the card on Home, Watch it opens the story, and a story opened some other
// way first means no pop-up. The clock is moved to the end of the year inside the page; the sample ledger is this year's.
import { session, sleep, APP } from './harness.mjs'

const S = await session()
const YEAR = new Date().getFullYear()
const ok = []
const check = (name, pass, detail = '') => {
  ok.push(!!pass)
  console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : detail)
}
let clock = null
const setDay = async (y, m, d) => {
  if (clock) await S.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clock })
  const r = await S.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => { const R = Date, off = new R(${y}, ${m - 1}, ${d}, 10).getTime() - R.now();
      class D extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off) } static now() { return R.now() + off } }
      window.Date = D })()`,
  })
  clock = r.identifier ?? r.result?.identifier
}
const POP = `document.querySelector('[role=dialog][aria-label="Your ${YEAR} Wrapped is ready"]')`
const NEWS = `document.querySelector('[role=dialog][aria-label^="What\\'s new"]')`
const press = t =>
  S.evaluate(
    `[...document.querySelectorAll('[role=dialog] button')].find(b => b.textContent.trim() === '${t}')?.click()`,
  )
const meta = (key, value) =>
  S.evaluate(
    `(async () => { const { default: db } = await import('/src/db/db.ts'); ${value === null ? `await db.meta.delete('${key}')` : `await db.meta.put({ key: '${key}', value: ${JSON.stringify(value)} })`} })()`,
  )
const home = async () => {
  await S.goto(APP + '/', 1200)
  await S.until(`!!document.querySelector('#root')?.innerText.trim()`, 20000)
}
const size = (width, height, mobile) =>
  S.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile })
const layout = (mode, theme) =>
  S.evaluate(`localStorage.setItem('spendr-view-mode','${mode}'); localStorage.setItem('spendr-theme','${theme}')`)

try {
  await size(393, 852, true)
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  await layout('phone', 'dark')

  await setDay(YEAR, 12, 25)
  await home()
  await sleep(1200)
  check('December 25: nothing yet', !(await S.evaluate(`!!${POP}`)))
  await S.goto(APP + `/wrapped/${YEAR}`, 1500)
  check('and its page says when', await S.until(`/opens on December 26/.test(document.body.innerText)`, 15000))

  await setDay(YEAR, 12, 29)
  await meta('whatsNewSeen', '0.0.1')
  await home()
  check('December 29: the pop-up shows', await S.until(`!!${POP}`, 15000))
  check('and What’s New waits its turn', !(await S.evaluate(`!!${NEWS}`)))
  // Once it has slid all the way in.
  await S.until(`${POP}.getBoundingClientRect().bottom <= innerHeight`, 5000)
  await sleep(500)
  check(
    'it fits the screen',
    await S.evaluate(
      `(() => { const r = ${POP}.getBoundingClientRect(); const b = ${POP}.querySelector('[data-sheet-body]'); return r.top >= 0 && r.bottom <= innerHeight && b.scrollHeight <= b.clientHeight + 1 })()`,
    ),
    await S.evaluate(
      `(() => { const r = ${POP}.getBoundingClientRect(); const b = ${POP}.querySelector('[data-sheet-body]'); return JSON.stringify([r.top, r.bottom, innerHeight, b.scrollHeight, b.clientHeight]) })()`,
    ),
  )
  await S.shot('year-ready-phone-dark.png')
  await press('Later')
  check('Later closes it', await S.until(`!${POP}`, 5000))
  await sleep(600)
  check('with nothing behind it', !(await S.evaluate(`!!document.querySelector('[role=dialog]')`)))
  check('and the card is still on Home', await S.evaluate(`/Your Wrapped is ready/.test(document.body.innerText)`))
  await home()
  check('the next time, What’s New has its turn', await S.until(`!!${NEWS}`, 15000))
  check('and the pop-up does not come back', !(await S.evaluate(`!!${POP}`)))
  await press('Got it')
  await sleep(500)

  await meta('yearWrappedSeen', null)
  await layout('phone', 'light')
  await size(320, 568, true)
  await home()
  await S.until(`!!${POP}`, 15000)
  await sleep(700)
  check(
    'it fits the smallest phone, both buttons in reach',
    await S.evaluate(
      `[...${POP}.querySelectorAll('button')].every(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight })`,
    ),
  )
  await S.shot('year-ready-phone-small.png')
  await size(393, 852, true)
  await press('Watch it')
  check(
    'Watch it opens the story',
    await S.until(
      `location.pathname === '/wrapped/${YEAR}' && /Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`,
      20000,
    ),
    await S.evaluate(`location.pathname`),
  )
  await home()
  await sleep(1200)
  check('and once watched it is not announced', !(await S.evaluate(`!!${POP}`)))

  await meta('yearWrappedSeen', null)
  await S.goto(APP + `/wrapped/${YEAR}`, 2500)
  await S.until(
    `/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`,
    20000,
  )
  await home()
  await sleep(1200)
  check('opened from the bell first: no pop-up after', !(await S.evaluate(`!!${POP}`)))

  // Its row on Insights, and the bell's line on January 1 for somebody who watched it in December.
  await S.goto(APP + '/insights', 1500)
  check('it is a row on Insights', await S.until(`!!document.querySelector('a[href="/wrapped/${YEAR}"]')`, 15000))
  await setDay(YEAR + 1, 1, 1)
  await home()
  await sleep(1200)
  check('January 1: watched already, so no second pop-up', !(await S.evaluate(`!!${POP}`)))
  check('and the card is on Home', await S.evaluate(`/Your Wrapped is ready/.test(document.body.innerText)`))
  await S.goto(APP + '/notifications', 1500)
  check(
    'the bell says the whole year is in',
    await S.until(`/Your ${YEAR} Wrapped is ready/.test(document.body.innerText)`, 15000),
  )
  check(
    'and it is unread',
    await S.evaluate(
      `(async () => { const { default: db } = await import('/src/db/db.ts'); const rows = await db.meta.toArray(); return !JSON.stringify(rows).includes('recap:${YEAR}-12') })()`,
    ),
  )

  await setDay(YEAR, 12, 29)
  await meta('yearWrappedSeen', null)
  await layout('desktop', 'light')
  await size(1440, 900, false)
  await home()
  check('a computer shows it too', await S.until(`!!${POP}`, 15000))
  await sleep(600)
  await S.shot('year-ready-desktop.png')
  await press('Later')
  await sleep(600)
  await S.goto(APP + '/insights', 1500)
  check(
    'and has its tile on Insights',
    await S.until(`!!document.querySelector('a.d-wrapped-tile[href="/wrapped/${YEAR}"]')`, 15000),
  )
  await S.shot('year-ready-desktop-insights.png')

  await setDay(YEAR + 1, 1, 15)
  await home()
  await sleep(1200)
  check('January 15: no longer news', !(await S.evaluate(`!!${POP}`)))
} catch (e) {
  check('the run finished', false, String(e?.stack ?? e))
}
await S.close()
console.log(`${ok.filter(Boolean).length}/${ok.length} passed`)
process.exit(ok.every(Boolean) ? 0 : 1)
