// Everything that opens, caught half way: closed while it is still opening,
// opened again while it is still closing, and pressed over and over. It has to
// turn round from where it is, let the page be pressed the moment it starts to
// leave, and end up the way the last press left it.
//
//   APP_PORT=5190 node dev/qa/interrupt.mjs          a computer
//   W=393 APP_PORT=5190 node dev/qa/interrupt.mjs    a phone
//   PART=1/2                                         half of them, to run two side by side
//
// The page watches itself, a frame at a time, with animations running at a
// fifth of their speed: a headless tab skips frames, and a 160ms fade is over
// before one is looked at.
/* global document, location, performance, window, getComputedStyle, requestAnimationFrame, KeyboardEvent, PointerEvent, localStorage */
import { APP, session, sleep } from './harness.mjs'
import { seedIdb } from './seed.mjs'

const W = Number(process.env.W || 1440)
const PHONE = W < 760
const SLOW = 0.2
const [PART, PARTS] = (process.env.PART || '1/1').split('/').map(Number)

/** Runs in the page. `how` says which of its helpers opens and closes the thing. */
const inPage = `(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms))
  const frame = () => new Promise(r => requestAnimationFrame(r))
  const byText = (sel, t) => [...document.querySelectorAll(sel)].find(e => (e.getAttribute('aria-label') ?? e.textContent).trim().startsWith(t))
  const press = el => el.click()
  // How far open it is: how opaque, how close to its place, how tall.
  const look = el => {
    const cs = getComputedStyle(el)
    const m = cs.transform === 'none' ? [1, 0, 0, 1, 0, 0] : cs.transform.match(/-?[\\d.]+/g).map(Number)
    return { opacity: Number(cs.opacity), y: m[5], x: m[4], h: el.getBoundingClientRect().height }
  }
  window.__qa = { wait, frame, byText, press, look }
})()`

const catchIt = `async ({ open, close, panel, by, over }) => {
  const { wait, frame, look } = window.__qa
  const run = async code => { await (0, eval)('(async () => {' + code + '})()') }
  const find = () => document.querySelector(panel)
  const until = async (test, ms) => { const t = performance.now(); while (performance.now() - t < ms) { if (test()) return true; await frame() } return false }
  const watch = async ms => { const out = []; const t = performance.now(); while (performance.now() - t < ms || out.length < 2) { const el = find(); if (!el) break; out.push(look(el)); await frame() } return out }
  const v = l => by === 'opacity' ? l.opacity : by === 'height' ? l.h : -Math.abs(l[by])
  const res = {}

  // Closed while it opens.
  await run(open)
  if (!(await until(find, 3000))) return { missing: true }
  await wait(130)
  const a = find()
  const mid = v(look(a))
  await run(close)
  const down = (await watch(80)).map(v)
  res.closing = { mid, most: Math.max(...down), n: down.length }
  if (over) {
    // The page, not the thing that is leaving, is under a click.
    const at = document.elementFromPoint(over[0], over[1])
    res.under = at ? !at.closest('[data-leaving], .is-exiting, .d-pop, .d-drawer, .sheet-panel, .sheet-panel-exit, .sheet-overlay') : false
  }
  res.gone = by === 'height' ? true : await until(() => !find() || find().matches('[data-leaving], .is-exiting, .sheet-panel-exit') === false && !find(), 1500)
  await wait(300)
  return res
}`

const reopen = `async ({ open, close, panel, by }) => {
  const { wait, frame, look } = window.__qa
  const run = async code => { await (0, eval)('(async () => {' + code + '})()') }
  const find = () => document.querySelector(panel)
  const v = l => by === 'opacity' ? l.opacity : by === 'height' ? l.h : -Math.abs(l[by])
  // Open and at rest already; its closing is slowed from outside.
  const el = find()
  await run(close)
  await wait(60)
  const half = v(look(find() ?? el))
  await run(open)
  const seen = []
  const t = performance.now()
  while (performance.now() - t < 90 || seen.length < 3) { const e = find(); seen.push(e ? v(look(e)) : -Infinity); await frame() }
  return { half, least: Math.min(...seen), same: find() === el }
}`

const spam = `async ({ open, close, panel, by }) => {
  const { wait, look } = window.__qa
  const run = async code => { await (0, eval)('(async () => {' + code + '})()') }
  const here = () => { const el = document.querySelector(panel); return !!el && !el.matches('[data-leaving], .is-exiting, .sheet-panel-exit') && (by === 'height' ? el.getBoundingClientRect().height > 20 : look(el).opacity > 0.98) }
  // Starts shut. An odd number of presses ends open, one more ends shut.
  for (let i = 0; i < 7; i++) { await run(i % 2 ? close : open); await wait(45) }
  await wait(700)
  const open7 = here()
  await run(close)
  await wait(700)
  return { open7, shut8: !here() }
}`

const click = (sel, text) =>
  text
    ? `window.__qa.byText(${JSON.stringify(sel)}, ${JSON.stringify(text)}).click()`
    : `document.querySelector(${JSON.stringify(sel)}).click()`
const scrimDown = `document.querySelector('[role="menu"]')?.previousElementSibling.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`

const MODAL = '.sheet-panel, .sheet-panel-exit'
const CASES = PHONE
  ? [
      {
        // Not the Add button's: that one ignores a tap for a moment after its menu goes (ui/tapGuard).
        name: 'a menu',
        at: '/design-system/sheets',
        open: click('button', 'Open a menu'),
        close: scrimDown,
        panel: '[role="menu"]',
        by: 'opacity',
      },
      {
        name: 'a sheet',
        at: '/design-system/sheets',
        open: click('button', 'Open a form'),
        close: click('.sheet-overlay'),
        panel: MODAL,
        by: 'y',
      },
    ]
  : [
      {
        name: 'the bell',
        at: '/goals',
        open: click('button[aria-label^="Notifications"]'),
        close: click('button[aria-label^="Notifications"]'),
        panel: '.d-pop',
        by: 'opacity',
        over: [500, 700],
      },
      {
        name: 'a modal',
        at: '/goals',
        open: click('main button', 'New goal'),
        close: click('.sheet-overlay'),
        panel: MODAL,
        by: 'opacity',
        over: [300, 500],
      },
      {
        name: 'a question',
        at: '/design-system/desktop',
        open: click('main button', 'Open a dialog'),
        close: click('.d-scrim'),
        panel: '.d-modal',
        by: 'opacity',
        over: [300, 500],
      },
      {
        name: 'a side panel',
        at: '/design-system/desktop',
        open: click('main button', 'Open a drawer'),
        close: click('.d-drawer-scrim'),
        panel: '.d-drawer',
        by: 'opacity',
        over: [500, 500],
      },
    ]
CASES.push({
  name: 'a row that opens',
  at: PHONE ? '/design-system/cards' : '/design-system/cards',
  open: `const b = document.querySelector('button[aria-expanded="false"][aria-controls]'); if (b) { window.__row = b.getAttribute('aria-controls'); b.click() }`,
  close: `document.querySelector('button[aria-expanded="true"][aria-controls="' + window.__row + '"]')?.click()`,
  panel: `[role="region"][aria-labelledby]`,
  by: 'height',
})

const S = await session()
try {
  await S.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PHONE ? 852 : 900,
    deviceScaleFactor: 1,
    mobile: PHONE,
  })
  await S.goto(APP, 2500)
  await S.evaluate(`localStorage.setItem('spendr-view-mode', '${PHONE ? 'phone' : 'desktop'}')`)
  await S.evaluate(seedIdb())
  await S.send('Animation.enable')
  const rate = playbackRate => S.send('Animation.setPlaybackRate', { playbackRate })
  const ask = (fn, c) => S.evaluate(`(${fn})(${JSON.stringify(c)})`)

  const mine = CASES.filter(
    (x, i) => i % PARTS === PART - 1 && (!process.env.ONLY || x.name.includes(process.env.ONLY)),
  )
  for (const c of mine) {
    await rate(1)
    await S.goto(`${APP}${c.at}`, 400)
    await S.evaluate(inPage)
    // What is waited for is the very thing that gets pressed.
    const there = c.open.replace(/\.click\(\)$/, '')
    if (
      !(await S.until(
        c.by === 'height' ? `document.querySelector('button[aria-expanded][aria-controls]')` : there,
        40000,
      ))
    ) {
      S.check(`${c.name}: there to press`, false, c.at)
      continue
    }
    await sleep(900)
    await S.evaluate(inPage)

    await rate(SLOW)
    const r = await ask(catchIt, c)
    if (r.missing) {
      S.check(`${c.name}: opens`, false)
      continue
    }
    const slack = c.by === 'opacity' ? 0.03 : 4
    S.check(
      `${c.name}: closed half way, it never opens further`,
      r.closing.most <= r.closing.mid + slack,
      JSON.stringify(r.closing),
    )
    if (c.over) S.check(`${c.name}: the page can be pressed as it leaves`, r.under)
    S.check(`${c.name}: then it is gone`, r.gone)

    await rate(1)
    await S.evaluate(`(async () => { ${c.open} })()`)
    await sleep(900)
    await rate(SLOW)
    const o = await ask(reopen, c)
    S.check(
      `${c.name}: opened again half way, it carries on from there`,
      o.same && o.least >= o.half - slack,
      JSON.stringify(o),
    )

    await rate(1)
    await S.evaluate(`(async () => { ${c.close} })()`)
    await sleep(700)
    const p = await ask(spam, c)
    S.check(
      `${c.name}: pressed over and over, it ends as the last press left it`,
      p.open7 && p.shut8,
      JSON.stringify(p),
    )
  }

  if (!PHONE && !process.env.ONLY && PART === PARTS) {
    // A form at its own address, closed by Back: the panel is off the page, and still seen leaving.
    await S.goto(`${APP}/accounts`, 400)
    await S.until(`document.querySelector('main')`, 40000)
    await S.evaluate(`window.__qa ?? ${inPage}`)
    await S.evaluate(inPage)
    await sleep(900)
    await S.evaluate(
      `window.__qa.byText('main button, main a', 'Add account')?.click() ?? window.__qa.byText('main button, main a', 'New account')?.click()`,
    )
    const up = await S.until(`location.pathname === '/accounts/new' && document.querySelector('.d-drawer')`, 8000)
    await sleep(700)
    await rate(SLOW)
    const g = await S.evaluate(`(async () => {
      const { look, wait } = window.__qa
      history.back()
      await wait(120)
      const el = document.querySelector('.d-drawer')
      const r = el && { ...look(el), inert: el.inert, path: location.pathname }
      await wait(1200)
      return { r, left: document.querySelectorAll('.d-drawer, .d-drawer-scrim').length }
    })()`)
    S.check(
      'a form at its own address: leaves after Back',
      !!up && !!g.r && g.r.opacity < 1 && g.r.opacity > 0.2 && g.r.inert && g.r.path === '/accounts',
      JSON.stringify(g),
    )
    S.check('and takes itself away', g.left === 0, JSON.stringify(g))
  }
} finally {
  await S.close()
}
