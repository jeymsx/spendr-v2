// What covers a phone's screen and is not a sheet: the achievements guide, an
// account's QR code, quick log. Back closes each one and stays on the page,
// focus goes in and comes back, and it fits the narrowest phone. And two
// things about sheets: one on its way out takes no more taps, and an amount
// changed after it was split goes back to the split.
/* global document, innerWidth, innerHeight */
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'

const W = Number(process.env.W || 320)

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail && !ok ? '  -- ' + detail : ''}`)
}
const s = await session()
const run = (fn, ...args) => s.evaluate(`(${fn.toString()})(${args.map(a => JSON.stringify(a)).join(', ')})`)
const open = async (path, settle = 2200) => {
  await s.goto(APP + path, settle)
}
const path = () => s.evaluate('location.pathname')
const back = async () => {
  await s.evaluate('history.back()')
  await s.sleep(900)
}
/** Focuses a button by its words, as a tap does, and presses it. */
const press = async (words, within = 'body') => {
  // A dev server draws a page's first visit late.
  await s.until(
    `[...document.querySelectorAll('button, a')].some(e => ${new RegExp(words, 'i')}.test((e.getAttribute('aria-label') || e.innerText).trim()))`,
    words.startsWith('^Back') ? 500 : 10000,
  )
  const found = await run(
    (w, inside) => {
      const re = new RegExp(w, 'i')
      const b = [...document.querySelector(inside).querySelectorAll('button, a')].find(
        e => re.test((e.getAttribute('aria-label') || e.innerText).trim()) && e.getClientRects().length,
      )
      b?.focus()
      b?.click()
      return !!b
    },
    words,
    within,
  )
  await s.sleep(800)
  return found
}
/** The dialog on top: its name, whether focus is in it, and how far it runs off the screen. */
const top = () =>
  run(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].at(-1)
    if (!d) return null
    const r = d.getBoundingClientRect()
    return {
      name: d.getAttribute('aria-label') || d.querySelector('h2, h3')?.textContent || '?',
      focus: d.contains(document.activeElement),
      off: Math.round(Math.max(0, -r.left, r.right - innerWidth, -r.top, r.bottom - innerHeight)),
    }
  })
const focused = () =>
  s.evaluate(`document.activeElement?.getAttribute('aria-label') || document.activeElement?.innerText?.trim() || ''`)

/** Back closes what `words` opens, on the page it was opened from. */
async function closesOnBack(what, page, words) {
  const pressed = await press(words)
  const up = await top()
  check(`${what} opens, with focus in it`, pressed && !!up?.focus, JSON.stringify({ pressed, up }))
  check(`${what} fits the screen at ${W}px`, up?.off === 0, JSON.stringify(up))
  await s.shot(`popup-${W}-${what.replace(/\W+/g, '-')}.png`)
  await back()
  check(
    `Back closes ${what} and stays`,
    !(await top()) && (await path()) === page,
    `${JSON.stringify(await top())} @ ${await path()}`,
  )
  check(`focus goes back to what opened ${what}`, new RegExp(words, 'i').test(await focused()), await focused())
}

try {
  await s.send('Emulation.setDeviceMetricsOverride', { width: W, height: 700, deviceScaleFactor: 2, mobile: true })
  await open('/', 3000)
  await s.evaluate(seedIdb())
  const card = await s.evaluate(`(async () => {
    const db = await new Promise((res, rej) => { const q = indexedDB.open('SpendrDB'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) })
    const t = db.transaction(['accounts', 'meta'], 'readwrite')
    const rows = await new Promise(res => { const q = t.objectStore('accounts').getAll(); q.onsuccess = () => res(q.result) })
    const a = rows.find(r => r.type !== 'credit')
    const c = document.createElement('canvas'); c.width = 50; c.height = 70
    t.objectStore('accounts').put({ ...a, qrImage: c.toDataURL() })
    t.objectStore('meta').put({ key: 'skipConfirm', value: true })
    await new Promise(res => { t.oncomplete = res })
    db.close()
    return a.id
  })()`)
  // The first load after the ledger lands celebrates a badge or two.
  await open('/', 3000)
  for (let i = 0; i < 6 && (await run(() => !!document.querySelector('.celebrate'))); i++) {
    if (i === 0) {
      await back()
      check('Back leaves a celebration and stays on Home', (await path()) === '/', await path())
    } else await press('^Back to Home$')
  }

  await open('/achievements')
  await closesOnBack('the guide', '/achievements', '^How achievements work$')

  await open(`/accounts/${card}`)
  await closesOnBack('the QR code', `/accounts/${card}`, 'QR')

  // Quick log: hold the + in the tab bar.
  await open('/')
  const plus = await run(() => {
    const b = [...document.querySelectorAll('nav button')].find(e =>
      /add/i.test(e.getAttribute('aria-label') || e.innerText),
    )
    const r = b.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  })
  const hold = { ...plus, button: 'left', clickCount: 1 }
  await s.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...hold })
  await s.sleep(650)
  await s.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...hold })
  await s.sleep(700)
  const quick = await top()
  check(
    'quick log opens as a dialog, typing into it',
    quick?.name === 'Quick log' && quick.focus,
    JSON.stringify(quick),
  )
  await back()
  check('Back closes quick log and stays', !(await top()) && (await path()) === '/', await path())

  // A sheet on its way out.
  await open('/')
  await run(() => {
    const b = [...document.querySelectorAll('nav button')].find(e =>
      /add/i.test(e.getAttribute('aria-label') || e.innerText),
    )
    b.click()
  })
  await s.sleep(800)
  const leaving = await s.evaluate(`new Promise(res => {
    document.querySelector('.sheet-overlay').click()
    setTimeout(() => {
      const p = document.querySelector('.sheet-panel-exit')
      res(p ? getComputedStyle(p).pointerEvents : 'gone')
    }, 80)
  })`)
  check('a sheet on its way out takes no taps', leaving === 'none', leaving)

  // The amount, changed after it was split.
  await open('/expense', 2500)
  const type = async (label, text) => {
    await run(l => {
      const e = [...document.querySelectorAll('input')].find(x => (x.getAttribute('aria-label') || '').startsWith(l))
      e?.focus()
      e?.select()
    }, label)
    await s.send('Input.insertText', { text })
    await s.sleep(300)
  }
  await type('Amount', '500')
  await press('^Split or share$')
  await press('Add category')
  await type('Amount for', '200')
  await s.shot(`popup-${W}-split.png`)
  await press('^Done$')
  const legs = await run(() => /Split 2 ways/.test(document.body.innerText))
  check('an expense splits two ways', legs)
  await type('Amount', '800')
  await press('Paying from|account', '#app-main')
  await run(() =>
    [...document.querySelectorAll('[role=dialog] button')]
      .find(b => /^BPI(?! Credit)/.test(b.innerText.trim()))
      ?.click(),
  )
  await s.sleep(900)
  await press('^(Save|Review)', '#app-main')
  await s.sleep(500)
  const again = await run(() => ({
    split: [...document.querySelectorAll('input')].some(e => /^Amount for/.test(e.getAttribute('aria-label') || '')),
    first: document.body.innerText.includes('600'),
  }))
  check(
    'changing the amount after a split goes back to the split',
    again.split,
    `${await path()} ${JSON.stringify(again)}`,
  )
  check('where the first category takes up the difference', again.first)
  await s.shot(`popup-${W}-split-again.png`)
} finally {
  await s.close()
  console.log(`\n${failures ? failures + ' FAILED' : 'all passed'}`)
  process.exitCode = failures ? 1 : 0
}
