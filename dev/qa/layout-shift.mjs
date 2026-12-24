// Nothing moves that nobody moved. Every page of a real build, on a slow
// phone connection with nothing kept from before, watched as it puts itself
// together: anything already on the screen that then jumps is written down,
// with what it was and how far it went.
//
//   npx vite build --outDir <folder> && DIST=<folder> node dev/qa/layout-shift.mjs
//   HOW=load     each page opened cold (the default)
//   HOW=go       each page reached from another, as a tap does
//   HOW=press    each kind of button on it pressed, and what moves after
//   W=1440  THEME=dark  DATA=worst  ONLY=/a,/b  PART=2/3   as in walk.mjs
//   VIDEO=1      a film of each page, what jumps outlined in red
//   LABEL=before the folder its report goes in
/* global document, window */
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { OUT, session } from './harness.mjs'
import { seedIdb } from './seed.mjs'
import { serveBuild } from './serve.mjs'
import { stateData } from './state-data.mjs'
import { findPresses, OPENED, pagesFor } from './walk.mjs'
import { worstData } from './worst-data.mjs'

const W = Number(process.env.W || 393)
const PHONE = W < 760
const HOW = process.env.HOW || 'load'
const DATA = process.env.DATA || 'sample'
const ONLY = process.env.ONLY?.split(',')
const [PART, PARTS] = (process.env.PART || '1/1').split('/').map(Number)
const DIR = join(OUT, 'layout-shift', process.env.LABEL || 'now')
mkdirSync(DIR, { recursive: true })

/* Chrome's own "Slow 4G", which is what a bad day on a phone looks like. */
const SLOW = {
  offline: false,
  latency: 562.5,
  downloadThroughput: (1.6e6 * 0.9) / 8,
  uploadThroughput: (750e3 * 0.9) / 8,
}
/** Movement Chrome scores this low is a pixel of rounding. */
const QUIET = 0.0005

/* Runs before anything of the page's does. */
function watch(film) {
  window.__shifts = []
  const name = n => {
    const bits = []
    for (
      let el = n?.nodeType === 3 ? n.parentElement : n;
      el && el !== document.body && bits.length < 4;
      el = el.parentElement
    )
      bits.unshift(
        el.tagName.toLowerCase() +
          (el.id && !/^:|«/.test(el.id) ? '#' + el.id : '') +
          [...el.classList]
            .slice(0, 4)
            .map(c => '.' + c)
            .join(''),
      )
    return bits.join(' > ')
  }
  const box = r => [r.x, r.y, r.width, r.height].map(Math.round)
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) {
      window.__shifts.push({
        t: Math.round(e.startTime),
        value: e.value,
        input: e.hadRecentInput,
        moved: e.sources.map(s => ({
          what: name(s.node),
          button: !!(s.node?.nodeType === 3 ? s.node.parentElement : s.node)?.closest?.(
            'a, button, input, select, textarea, [role=button], [role=tab]',
          ),
          from: box(s.previousRect),
          to: box(s.currentRect),
        })),
      })
      if (film)
        for (const s of e.sources) {
          const r = s.currentRect
          const mark = document.createElement('div')
          mark.style.cssText = `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;outline:3px solid red;z-index:9999;pointer-events:none`
          document.documentElement.append(mark)
          setTimeout(() => mark.remove(), 900)
        }
    }
  }).observe({ type: 'layout-shift', buffered: true })
}

/** As Chrome adds them up: the worst five seconds, a second's quiet ending a run. */
function score(shifts) {
  let worst = 0
  let sum = 0
  let first = 0
  let last = -Infinity
  for (const s of shifts) {
    if (s.t - last > 1000 || s.t - first > 5000) [sum, first] = [0, s.t]
    sum += s.value
    last = s.t
    worst = Math.max(worst, sum)
  }
  return worst
}

/** Frames as they are drawn, made into a film once the page is done. */
async function film(s, file) {
  const dir = join(DIR, file)
  mkdirSync(dir, { recursive: true })
  const frames = []
  const grab = m => {
    if (m.method !== 'Page.screencastFrame') return
    frames.push(m.params.metadata.timestamp)
    writeFileSync(join(dir, `${frames.length}.jpg`), Buffer.from(m.params.data, 'base64'))
    s.send('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {})
  }
  s.listeners.push(grab)
  await s.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 })
  return async () => {
    await s.send('Page.stopScreencast')
    s.listeners.splice(s.listeners.indexOf(grab), 1)
    if (!frames.length) return
    const list = frames
      .map((t, i) => `file '${i + 1}.jpg'\nduration ${Math.max(0.02, (frames[i + 1] ?? t + 1) - t).toFixed(3)}`)
      .join('\n')
    writeFileSync(join(dir, 'list.txt'), list)
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'concat',
        '-i',
        'list.txt',
        '-vf',
        'pad=ceil(iw/2)*2:ceil(ih/2)*2',
        '-r',
        '30',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        resolve(DIR, file + '.mp4'),
      ],
      { cwd: dir },
    )
    rmSync(dir, { recursive: true, force: true })
  }
}

const app = await serveBuild(resolve(process.env.DIST || 'dist'))
const s = await session()
const report = []

const settle = () =>
  s.until(
    `(() => {
      const root = document.querySelector('main, .d-page, .web-pane')
      const now = location.pathname + (root?.innerText ?? '')
      const same = window.__was === now
      window.__was = now
      return same && now.length > 40 && !root.querySelector('.d-skel, .skeleton, [aria-busy="true"]')
    })()`,
    25000,
  )
const shifts = async () => (await s.evaluate('window.__shifts.splice(0)')).filter(x => x.value >= QUIET)
const slow = on =>
  s.send(
    'Network.emulateNetworkConditions',
    on ? SLOW : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 },
  )

const say = (page, found, settled = true) => {
  // Movement within half a second of a press is the press's own doing; after that, nobody asked.
  const unasked = found.filter(x => !x.input)
  const cls = score(unasked)
  const what = unasked.map(
    x =>
      `${x.t}ms ${x.value.toFixed(4)}: ` +
      x.moved
        .slice(0, 3)
        .map(m => `${m.button ? '[button] ' : ''}${m.what} ${m.from} -> ${m.to}`)
        .join('; '),
  )
  if (!settled) what.push('never finished loading')
  report.push({ page, cls, settled, found })
  s.check(page, !what.length, what.length ? `${cls.toFixed(4)} | ${what.join(' | ')}` : '')
}

try {
  await s.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PHONE ? 851 : 900,
    deviceScaleFactor: 1,
    mobile: PHONE,
  })
  if (!PHONE) await s.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await s.goto(app.url + '/', 1500)
  await s.evaluate(seedIdb())
  if (DATA === 'worst') await s.evaluate(worstData())
  else if (DATA !== 'sample') await s.evaluate(stateData(DATA))
  await s.evaluate(
    `localStorage.setItem('spendr-theme', '${process.env.THEME || 'light'}'); localStorage.setItem('spendr-view-mode', '${PHONE ? 'mobile' : 'desktop'}')`,
  )
  await s.goto(app.url + '/', 2500)
  await s.clickText('Back to Home')
  await s.sleep(500)

  // Nothing kept from before, not even by the app's own offline copy.
  await s.send('Network.setCacheDisabled', { cacheDisabled: true })
  await s.send('Network.setBypassServiceWorker', { bypass: true })
  await s.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${watch.toString()})(${!!process.env.VIDEO})` })
  if (PHONE) await s.send('Emulation.setCPUThrottlingRate', { rate: 4 })

  const pages = pagesFor({ phone: PHONE, data: DATA }).filter(
    (x, i) => (!ONLY || ONLY.includes(x)) && i % PARTS === PART - 1,
  )
  const file = p => `${W}-${HOW}${p.replace(/[^\w]+/g, '_')}`
  if (HOW !== 'load') {
    await s.goto(app.url + '/help', 1500)
    await settle()
  }
  for (const p of pages) {
    const stop = process.env.VIDEO && HOW !== 'press' ? await film(s, file(p)) : null
    if (HOW === 'load') {
      await slow(true)
      await s.goto(app.url + p, 0)
    } else {
      if (HOW === 'go') await slow(true)
      await s.evaluate(
        `window.__shifts.length = 0; history.pushState({}, '', ${JSON.stringify(p)}); dispatchEvent(new PopStateEvent('popstate')); true`,
      )
      await s.sleep(250)
    }
    const settled = await settle()
    // The late ones: a font, a chart, a price list that lands after the rest.
    await s.sleep(HOW === 'load' ? 2500 : 1200)
    await stop?.()
    await slow(false)
    const found = await shifts()
    if (HOW !== 'press') {
      say(p, found, settled)
      continue
    }
    const n = await s.evaluate(`(${findPresses.toString()})()`)
    for (let i = 0; i < n; i++) {
      const at = await s.evaluate(`(() => {
        const b = document.querySelector('[data-press="${i}"]')
        if (!b?.checkVisibility()) return null
        b.scrollIntoView({ block: 'center' })
        const r = b.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, name: (b.getAttribute('aria-label') || b.textContent).trim().replace(/\\s+/g, ' ').slice(0, 40), was: r.width }
      })()`)
      if (!at) continue
      await s.sleep(350)
      await s.evaluate('window.__shifts.length = 0')
      for (const type of ['mousePressed', 'mouseReleased'])
        await s.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 })
      await s.sleep(1300)
      say(`${p} > ${at.name}`, await shifts())
      const open = `!!document.querySelector(${JSON.stringify(OPENED)})`
      for (let k = 0; k < 2 && (await s.evaluate(open)); k++) {
        for (const type of ['keyDown', 'keyUp'])
          await s.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
        await s.sleep(450)
      }
      if ((await s.evaluate('location.pathname')) !== p || (await s.evaluate(open))) {
        await s.goto(app.url + p, 800)
        await settle()
        await s.evaluate(`(${findPresses.toString()})()`)
      }
    }
  }
  if (!pages.length) s.check('some page was opened', false, String(process.env.ONLY))
} finally {
  writeFileSync(join(DIR, `${W}-${HOW}-${PART}.json`), JSON.stringify(report))
  await s.close()
  app.stop()
}
