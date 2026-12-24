// Every screen in turn, with the realistic worst case in the ledger
// (worst-data.mjs), and a look at each: what worst-case.mjs and
// even-heights.mjs share. `probe` runs in the page and gives back a JSON
// list of what is wrong with it, empty when nothing is.
//
//   W=1440          a computer; under 760 is a phone (W=393)
//   THEME=dark
//   DATA=one        another ledger: worst (the default), empty, one, many, sample
//   TEXT=200        the letters twice their size, as someone who needs that sets them
//   SHEETS=1        also press what is on each page, and check what opens
//   ONLY=/a,/b      just these pages
//   DS=1            the design system's own pages instead
//   PART=2/3        the second third of them, to run three side by side
//   SHOTS=1         a picture of every page; one that fails is always kept
//   STYLE=clean     the clean style, which is Lights out in the dark
//   ACCENT=737373   another accent
/* global document */
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'
import { stateData } from './state-data.mjs'
import { worstData } from './worst-data.mjs'

const W = Number(process.env.W || 1440)
const PHONE = W < 760
const THEME = process.env.THEME || 'light'
const ONLY = process.env.ONLY?.split(',')
const [PART, PARTS] = (process.env.PART || '1/1').split('/').map(Number)
const SHEETS = !!process.env.SHEETS
const DATA = process.env.DATA || 'worst'
const TEXT = Number(process.env.TEXT || 100)
/** What the pictures are called, so two ledgers do not overwrite each other. */
const LOOK = [W, THEME, process.env.STYLE, process.env.ACCENT, DATA !== 'worst' && DATA, TEXT !== 100 && TEXT]
  .filter(Boolean)
  .join('-')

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
const DESIGN = [
  '',
  '/principles',
  '/colour',
  '/type',
  '/shape',
  '/motion',
  '/words',
  '/to-settle',
  '/screens',
  '/components',
  '/buttons',
  '/cards',
  '/inputs',
  '/feedback',
  '/sheets',
  ...(PHONE ? [] : ['/desktop']),
].map(p => '/design-system' + p)
/* The pages about one thing: which one, in each ledger. */
const ONE = {
  '/accounts/21': '/accounts/1',
  '/goals/90': '/goals/1',
  '/recurring/60': '/recurring/1',
  '/recurring/60/edit': '/recurring/1/edit',
  '/accounts/21/edit': '/accounts/1/edit',
}
const there = data => ({
  ...ONE,
  '/categories/Household%20supplies%20and%20repairs': '/categories/Food',
  '/debts/person/aleksandra%20wi%C5%9Bniewska-kowalczyk':
    data === 'many' ? '/debts/person/person%201' : '/debts/person/jo',
})
/* An id that ledger does not have is a page about nothing. */
const has = p => !/\/2\d(\/|$)|\/[67]0/.test(p)
/** Every page there is to open, on a phone or a computer, with that ledger in it. */
export function pagesFor({ phone, data }) {
  if (process.env.DS) return DESIGN
  const all = [...BOTH, ...(phone ? ['/notes/deleted'] : ['/insights/spending', '/settings/deleted'])]
  if (data === 'worst') return all
  const map = there(data)
  return [...new Set(all.map(p => map[p] ?? p))].filter(has)
}

/* Runs in the page. What a person could press on it, one of each kind: a
   list's first two rows stand for the rest. Links that only change page are
   left out, since those pages are on the list themselves. */
export function findPresses() {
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
export const OPENED = '.sheet-panel, .d-drawer, .d-pop, [role="dialog"], [role="menu"]'

/**
 * `name` starts the picture files; `after` gets the session once every page
 * has been seen. `look` is a probe that needs more than the page can tell it,
 * a picture say: it gets the session and gives back the same list. `height`
 * is the window's, for one that wants a whole page in view.
 */
export async function walkApp({ name, probe = () => '[]', look, after, height }) {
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
        // The design system draws its skeletons on purpose.
        const waits = !location.pathname.startsWith('/design-system') && document.querySelector('.d-skel, .skeleton, [aria-busy="true"]')
        return same && text.length > 20 && !waits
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
        const breaks = JSON.parse(await s.evaluate(`(${probe.toString()})()`))
        s.check(`${p} > ${label}`, breaks.length === 0, breaks.join(' | '))
        if (breaks.length) await s.shot(`${name}-${LOOK}${p.replace(/[^\w]+/g, '_')}-press${i}.png`)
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
      height: height ?? (PHONE ? 851 : 900),
      deviceScaleFactor: 1,
      mobile: PHONE,
    })
    if (!PHONE) await s.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await s.goto(APP + '/', 2500)
    await s.evaluate(seedIdb())
    if (DATA === 'worst') await s.evaluate(worstData())
    else if (DATA !== 'sample') await s.evaluate(stateData(DATA))
    if (process.env.STYLE === 'clean') await s.evaluate(`localStorage.setItem('spendr-style', 'flat')`)
    if (process.env.ACCENT) await s.evaluate(`localStorage.setItem('accentColor', '#${process.env.ACCENT}')`)
    await s.evaluate(`localStorage.setItem('spendr-theme', ${JSON.stringify(THEME)});
      localStorage.setItem('spendr-view-mode', ${JSON.stringify(PHONE ? 'mobile' : 'desktop')});
      localStorage.setItem('spendr-sidebar', ${JSON.stringify(process.env.SIDEBAR ?? 'open')})`)
    // The first load after the ledger lands celebrates badges; they are earned
    // once, so one visit clears the way for the rest.
    await s.goto(APP + '/', 2500)
    await s.clickText('Back to Home')
    if (TEXT !== 100) await s.evaluate(`document.documentElement.style.fontSize = '${TEXT}%'`)
    const pages = pagesFor({ phone: PHONE, data: DATA })
    for (const p of pages.filter((x, i) => (!ONLY || ONLY.includes(x)) && i % PARTS === PART - 1)) {
      const before = s.consoleLog.length
      const settled = await show(p)
      opened++
      const breaks = JSON.parse(await s.evaluate(`(${probe.toString()})()`))
      if (look) breaks.push(...(await look(s, p)))
      const errors = s.consoleLog.slice(before).filter(l => l.type === 'exception')
      if (!settled) breaks.push('never finished loading')
      if (errors.length) breaks.push('threw: ' + errors[0].text.slice(0, 120))
      s.check(p, breaks.length === 0, breaks.join(' | '))
      if (breaks.length || process.env.SHOTS)
        await s.shot(`${name}-${LOOK}${decodeURIComponent(p).replace(/[^\w]+/g, '_')}.png`)
      if (SHEETS) await pressEverything(p)
    }
    await after?.(s)
    // A mistyped ONLY must not read as a pass.
    if (!opened) s.check('some page was opened', false, String(process.env.ONLY))
  } finally {
    await s.close()
  }
}
