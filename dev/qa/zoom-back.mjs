// Back from a page an Insights card opened: the card is there again, and was never what the browser's transition ended on.
// An iPhone leaves whatever a transition ends on undrawn (WebKit 275698), and Chrome does not, so the second half is what
// stands in for an iPhone here. THEME=light|dark, STYLE=vivid|flat, OLD=1 for a browser without view transitions.
import { session, sleep, APP } from './harness.mjs'

const THEME = process.env.THEME || 'dark'
const STYLE = process.env.STYLE || 'flat'
const OLD = process.env.OLD === '1'
const S = await session()
try {
  await S.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  await S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
    localStorage.setItem('spendr-view-mode', 'phone'); localStorage.setItem('spendr-theme', '${THEME}'); localStorage.setItem('spendr-style', '${STYLE}')
  })()`)
  // Every element that is given the transition's name, by what it is.
  await S.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__named = [];
      ${OLD ? 'delete Document.prototype.startViewTransition;' : ''}
      new MutationObserver(ms => ms.forEach(m => {
        const e = m.target
        if (e.style?.viewTransitionName === 'insight-zoom') window.__named.push(e.dataset.zoom ? 'card' : e.id || 'copy')
      })).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] })`,
  })
  await S.goto(APP + '/insights', 1000)
  await S.until(`document.querySelector('[data-zoom="net"]')`, 30000)
  await sleep(1500)
  const box = key =>
    S.evaluate(
      `(() => { const e = document.querySelector('[data-zoom="${key}"]'); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } })()`,
    )
  const picture = async key =>
    (await S.send('Page.captureScreenshot', { format: 'png', clip: { ...(await box(key)), scale: 1 } })).data
  const tap = async (x, y) => {
    await S.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await sleep(60)
    await S.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  for (const key of ['net', 'income', 'trend']) {
    await S.evaluate(`document.querySelector('[data-zoom="${key}"]').scrollIntoView({ block: 'center' })`)
    await sleep(900)
    const before = await picture(key)
    const b = await box(key)
    await tap(b.x + b.width / 2, b.y + b.height / 2)
    const opened = await S.until(
      `location.pathname === '/insights/trend' && !document.documentElement.dataset.zoom && !document.querySelector('.zoom-surface')`,
    )
    await sleep(700)
    await S.evaluate(`window.__named = []`)
    const back = await S.evaluate(
      `(() => { const b = [...document.querySelectorAll('button')].find(b => /back/i.test(b.getAttribute('aria-label') || '')); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`,
    )
    await tap(back.x, back.y)
    await S.until(
      `location.pathname === '/insights' && !document.documentElement.dataset.zoom && !document.querySelector('.zoom-surface')`,
    )
    await sleep(1500)
    S.check(`${key}: opens its page and comes back`, opened)
    S.check(`${key}: the card looks as it did`, before === (await picture(key)))
    const named = await S.evaluate(`window.__named`)
    S.check(
      `${key}: the page closed into ${OLD ? 'a plain surface' : 'a copy'}, not the card`,
      !named.includes('card') && named.includes('copy') === !OLD,
      named.join(),
    )
    S.check(
      `${key}: nothing is left behind`,
      await S.evaluate(
        `![...document.querySelectorAll('*')].some(e => e.style?.viewTransitionName) && !document.querySelector('body > a, body > .card')`,
      ),
    )
  }
} finally {
  await S.close()
}
