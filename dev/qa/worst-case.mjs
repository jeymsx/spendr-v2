// Every screen with the realistic worst case (worst-data.mjs): nothing wider
// than its page, no table past its panel, nothing spilling out of its card, no
// words cut off without an ellipsis, no amount shortened, no words on top of
// each other.
//
//   W=1440          a computer; under 760 is a phone (W=393)
//   THEME=dark
//   SHEETS=1        also press what is on each page, and check what opens
//   ONLY=/a,/b      just these pages
//   PART=2/3        the second third of them, to run three side by side
//   SHOTS=1         a picture of every page; one that fails is always kept
/* global document, getComputedStyle, NodeFilter */
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'
import { worstData } from './worst-data.mjs'

const W = Number(process.env.W || 1440)
const PHONE = W < 760
const THEME = process.env.THEME || 'light'
const ONLY = process.env.ONLY?.split(',')
const [PART, PARTS] = (process.env.PART || '1/1').split('/').map(Number)
const SHEETS = !!process.env.SHEETS

const BOTH = [
  '/',
  '/transactions',
  '/accounts',
  '/accounts/21',
  '/accounts/22',
  '/accounts/23',
  '/accounts/25',
  '/insights',
  '/insights/trend',
  '/insights/net-worth',
  '/insights/forecast',
  '/budget',
  '/categories/Household%20supplies%20and%20repairs',
  '/goals',
  '/goals/90',
  '/recurring',
  '/recurring/60',
  '/recurring/70',
  '/recurring/60/edit',
  '/debts',
  '/debts/person/aleksandra%20wi%C5%9Bniewska-kowalczyk',
  '/wishlist',
  '/notes',
  '/notifications',
  '/expense',
  '/inflow',
  '/import',
  '/accounts/new',
  '/accounts/21/edit',
  '/accounts/22/statements',
  '/achievements',
  '/help',
  '/insights/accounts',
  '/insights/expenses',
  '/insights/forecast/settings',
  '/insights/trend/settings',
  '/recurring/new',
  '/transactions/deleted',
  '/transfer',
  '/settings',
  '/settings/categories',
  '/settings/budgets',
  '/settings/templates',
  '/settings/accent',
  '/settings/app-lock',
  '/settings/backup',
  '/settings/changelog',
  '/settings/feedback',
  '/settings/preferences',
  '/settings/profile',
  '/settings/rates',
  '/settings/reports',
  '/settings/sync',
]
const PAGES = [...BOTH, ...(PHONE ? ['/notes/deleted'] : ['/insights/spending', '/settings/deleted'])]

/* Runs in the page. What a person could press on it, one of each kind: a
   list's first two rows stand for the rest. Links that only change page are
   left out, since those pages are on the list themselves. */
function findPresses() {
  const seen = {}
  let n = 0
  const root = document.querySelector('main, .d-page, .web-pane') ?? document.body
  for (const el of root.querySelectorAll('button, [role="button"], tr[data-row], select')) {
    el.removeAttribute('data-press')
    if (el.disabled || el.tagName === 'SELECT' || !el.checkVisibility?.()) continue
    const kind = el.tagName + el.className.toString()
    if ((seen[kind] = (seen[kind] ?? 0) + 1) > 2 || n >= 14) continue
    el.setAttribute('data-press', String(n++))
  }
  return n
}
const OPENED = '.sheet-panel, .d-drawer, .d-pop, [role="dialog"], [role="menu"]'

/* Runs in the page. What a person would point at, not every stray pixel: a
   box inside something that scrolls sideways is where it should be. */
function findBreaks() {
  const out = []
  const seen = new Set()
  const say = (kind, el, by) => {
    const text = (el.textContent || el.getAttribute('aria-label') || el.tagName)
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 48)
    const key = kind + text
    if (seen.has(key)) return
    seen.add(key)
    out.push(`${kind}: "${text}"${by ? ` by ${Math.round(by)}px` : ''}`)
  }
  const css = el => getComputedStyle(el)
  const vw = document.documentElement.clientWidth
  const shown = el => {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
    if (el.closest('[aria-hidden="true"], .sr-only, [inert]')) return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }
  const scrollsX = el => /auto|scroll/.test(css(el).overflowX)

  for (const el of [document.scrollingElement, ...document.querySelectorAll('.d-page, .web-pane, .web-scroll')]) {
    const over = el.scrollWidth - el.clientWidth
    if (over > 1 && css(el).overflowX !== 'hidden') out.push(`page scrolls sideways by ${over}px`)
  }

  const CARD = '.d-panel, .card, .card-solid, .sheet-panel, .d-drawer, .d-pop'
  for (const t of document.querySelectorAll('.d-table')) {
    const box = t.closest(CARD)
    if (!box || !shown(t)) continue
    const over = t.getBoundingClientRect().right - box.getBoundingClientRect().right
    // The column that shares what is left: named by its header, crushed if the
    // others took it all. Nothing is cut off then, there is just no name.
    const heads = [...t.querySelectorAll('thead th')]
    t.querySelectorAll('colgroup col').forEach((c, i) => {
      const w = heads[i]?.getBoundingClientRect().width ?? 0
      if (!c.style.width && w < 130) out.push(`column crushed: ${heads[i]?.textContent} is ${Math.round(w)}px`)
    })
    if (over > 1) out.push(`table past its panel: ${t.getAttribute('aria-label') ?? ''} by ${Math.round(over)}px`)
  }

  // The words themselves, by where their glyphs land.
  const words = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    if (!n.data.trim() || !el || /^(SCRIPT|STYLE|OPTION|TITLE)$/.test(el.tagName) || el.closest('svg') || !shown(el))
      continue
    const range = document.createRange()
    range.selectNodeContents(n)
    const r = range.getBoundingClientRect()
    if (r.width < 1) continue
    let seenBox = { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    let ellipsis = false
    let sideways = false
    let fixed = false
    // What floats over the page is not cut by the boxes it was written inside.
    for (let p = el; p && p !== document.body && !fixed; p = p.parentElement) {
      const c = css(p)
      fixed = c.position === 'fixed'
      if (scrollsX(p) && p.scrollWidth > p.clientWidth + 1) sideways = true
      if (c.overflowX === 'visible' && c.overflowY === 'visible') continue
      const b = p.getBoundingClientRect()
      const cut = Math.max(seenBox.right - b.right, b.left - seenBox.left)
      const soft = c.textOverflow === 'ellipsis' || c.webkitLineClamp !== 'none'
      if (cut > 1.5 && !sideways) {
        if (soft) ellipsis = true
        else if (!ellipsis) say('cut off', el, cut)
      }
      seenBox = {
        left: Math.max(seenBox.left, b.left),
        right: Math.min(seenBox.right, b.right),
        top: Math.max(seenBox.top, b.top),
        bottom: Math.min(seenBox.bottom, b.bottom),
      }
    }
    if (ellipsis && /^[-−+]?\s*[₱$]\s?[\d,.]+[KM]?$/.test(n.data.trim())) say('amount shortened', el)
    if (sideways) continue
    const card = el.closest(CARD)
    if (card) {
      const c = card.getBoundingClientRect()
      const over = Math.max(seenBox.right - c.right, c.left - seenBox.left)
      if (over > 1) say('outside its card', el, over)
    }
    if (seenBox.right > vw + 1 && seenBox.left < vw) say('off the screen', el, seenBox.right - vw)
    if (seenBox.right - seenBox.left > 2 && seenBox.bottom - seenBox.top > 2) words.push({ el, b: seenBox })
  }

  for (const el of document.querySelectorAll('button, a, input, select')) {
    const card = el.closest(CARD)
    if (!card || el === card || !shown(el)) continue
    let sideways = false
    for (let p = el.parentElement; p && p !== card; p = p.parentElement) if (scrollsX(p)) sideways = true
    if (sideways) continue
    const over = el.getBoundingClientRect().right - card.getBoundingClientRect().right
    if (over > 1.5) say('control outside its card', el, over)
  }

  // Words on words, in the same card or row only: a sheet is meant to cover a page.
  const rows = new Map()
  for (const w of words) {
    const home = w.el.closest('tr, li, button, a, .d-panel-head, .page-header') ?? w.el.closest(CARD)
    if (!home || css(w.el).position === 'absolute') continue
    if (!rows.has(home)) rows.set(home, [])
    rows.get(home).push(w)
  }
  for (const list of rows.values())
    for (let i = 0; i < list.length && i < 60; i++)
      for (let j = i + 1; j < list.length && j < 60; j++) {
        const a = list[i]
        const b = list[j]
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue
        const x = Math.min(a.b.right, b.b.right) - Math.max(a.b.left, b.b.left)
        const y = Math.min(a.b.bottom, b.b.bottom) - Math.max(a.b.top, b.b.top)
        if (x > 3 && y > 6) say(`on top of "${b.el.textContent.trim().slice(0, 24)}"`, a.el, x)
      }
  if (/\b(NaN|undefined|Invalid Date)\b/.test(document.body.innerText))
    out.push('NaN, undefined or Invalid Date on the page')
  // One wide table breaks every row in it: three of a kind say enough.
  const counts = {}
  const few = out.filter(b => (counts[b.split(':')[0]] = (counts[b.split(':')[0]] ?? 0) + 1) <= 3)
  for (const [kind, n] of Object.entries(counts)) if (n > 3) few.push(`${kind}: ${n - 3} more`)
  return JSON.stringify(few)
}

const s = await session()

let opened = 0
const show = async p => {
  // Moved to inside the app, as a tap does: a reload a page took five minutes.
  await s.evaluate(
    `history.pushState({}, '', ${JSON.stringify(p)}); dispatchEvent(new PopStateEvent('popstate')); true`,
  )
  await s.sleep(250)
  /* The page's own words, twice the same. The menu bar alone is words enough
     to look like a page, and an empty page breaks nowhere: this once passed
     every phone page before it had loaded. */
  const settled = await s.until(
    `(() => {
      const root = document.querySelector('main, .d-page, .web-pane') ?? document.body
      const text = root.innerText.replace('Pull to sign in', '').trim()
      const now = location.pathname + text
      const same = window.__qaText === now
      window.__qaText = now
      return same && text.length > 20 && !document.querySelector('.d-skel, .skeleton, [aria-busy="true"]')
    })()`,
    15000,
  )
  await s.sleep(400)
  return settled
}

/** Presses each kind of button on a page and checks whatever opens over it. */
async function pressEverything(p) {
  const n = await s.evaluate(`(${findPresses.toString()})()`)
  const here = await s.evaluate('location.pathname + location.search')
  for (let i = 0; i < n; i++) {
    const label = await s.evaluate(
      `(() => { const b = document.querySelector('[data-press="${i}"]'); if (!b) return null; const t = (b.getAttribute('aria-label') || b.textContent).trim().replace(/\\s+/g, ' ').slice(0, 40); b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return t })()`,
    )
    if (label == null) continue
    await s.sleep(600)
    if (await s.evaluate(`!!document.querySelector(${JSON.stringify(OPENED)})`)) {
      const breaks = JSON.parse(await s.evaluate(`(${findBreaks.toString()})()`))
      s.check(`${p} > ${label}`, breaks.length === 0, breaks.join(' | '))
      if (breaks.length) await s.shot(`worst-${W}-${THEME}${p.replace(/[^\w]+/g, '_')}-press${i}.png`)
      for (const type of ['keyDown', 'keyUp'])
        await s.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await s.sleep(450)
    }
    const stuck = await s.evaluate(`!!document.querySelector(${JSON.stringify(OPENED)})`)
    if (stuck || (await s.evaluate('location.pathname + location.search')) !== here) {
      if (stuck) await s.goto(APP + p, 1500)
      await show(p)
      await s.evaluate(`(${findPresses.toString()})()`)
    }
  }
}
try {
  await s.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PHONE ? 851 : 900,
    deviceScaleFactor: 1,
    mobile: PHONE,
  })
  if (!PHONE) await s.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await s.goto(APP + '/', 2500)
  await s.evaluate(seedIdb())
  await s.evaluate(worstData())
  await s.evaluate(`localStorage.setItem('spendr-theme', ${JSON.stringify(THEME)});
    localStorage.setItem('spendr-view-mode', ${JSON.stringify(PHONE ? 'mobile' : 'desktop')});
    localStorage.setItem('spendr-sidebar', ${JSON.stringify(process.env.SIDEBAR ?? 'open')})`)
  // The first load after the ledger lands celebrates badges; they are earned
  // once, so one visit clears the way for the rest.
  await s.goto(APP + '/', 2500)
  await s.clickText('Back to Home')
  for (const p of PAGES.filter((x, i) => (!ONLY || ONLY.includes(x)) && i % PARTS === PART - 1)) {
    const before = s.consoleLog.length
    const settled = await show(p)
    opened++
    const breaks = JSON.parse(await s.evaluate(`(${findBreaks.toString()})()`))
    const errors = s.consoleLog.slice(before).filter(l => l.type === 'exception')
    if (!settled) breaks.push('never finished loading')
    if (errors.length) breaks.push('threw: ' + errors[0].text.slice(0, 120))
    s.check(p, breaks.length === 0, breaks.join(' | '))
    if (breaks.length || process.env.SHOTS)
      await s.shot(`worst-${W}-${THEME}${decodeURIComponent(p).replace(/[^\w]+/g, '_')}.png`)
    if (SHEETS) await pressEverything(p)
  }
  // A mistyped ONLY must not read as a pass.
  if (!opened) s.check('some page was opened', false, String(process.env.ONLY))
} finally {
  await s.close()
}
