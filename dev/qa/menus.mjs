/* The small menus (shared/ui/Menu) and the range calendar, on a phone.

     APP_PORT=5173 node dev/qa/menus.mjs        W=320 for the narrowest

   The Add button's menu opens above it and inside the screen, closes on a
   press outside without pressing what is there, on Back and on a pick, and a
   folder held down opens its own menu that outlives the finger's release.
   Then the filter's custom dates: two presses, either way round. */
import { APP, session, sleep } from './harness.mjs'

const W = Number(process.env.W || 393)
const S = await session()
try {
  await S.send('Emulation.setDeviceMetricsOverride', { width: W, height: 852, deviceScaleFactor: 2, mobile: true })
  await S.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await S.send('Page.navigate', { url: `${APP}/dev/seed-sample-data.html` })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  await S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
    localStorage.setItem('spendr-view-mode', 'phone')
  })()`)

  const path = () => S.evaluate(`location.pathname`)
  const menu = () =>
    S.evaluate(`(() => {
      const m = document.querySelector('[role="menu"]:not([data-leaving])')
      if (!m) return null
      const r = m.getBoundingClientRect()
      return { items: [...m.querySelectorAll('[role="menuitem"]')].map(i => i.textContent), top: r.top, left: r.left, right: r.right, bottom: r.bottom, shown: getComputedStyle(m).opacity === '1' }
    })()`)
  const at = sel =>
    S.evaluate(
      `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top } })()`,
    )
  const touch = (type, p) =>
    S.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p.x, y: p.y }] })
  const tap = async p => {
    await touch('touchStart', p)
    await sleep(40)
    await touch('touchEnd', p)
    await sleep(600)
  }
  const ADD = '[aria-label^="Add transaction"]'

  // ── The Add button ──
  await S.goto(`${APP}/`, 600)
  await S.until(`document.querySelector('${ADD}') && /Net worth/.test(document.body.innerText)`, 40000)
  await sleep(1200)
  const add = await at(ADD)
  await tap(add)
  let m = await menu()
  S.check('Add offers the three', m?.items.join() === 'Expense,Income,Transfer' && m.shown, m?.items)
  S.check(
    'above the button, inside the screen',
    m && m.bottom <= add.top && m.left >= 8 && m.right <= W - 8,
    JSON.stringify(m),
  )
  await S.shot(`menus-add-${W}.png`)
  await tap({ x: W / 2, y: 180 })
  S.check('a press outside closes it and presses nothing', !(await menu()) && (await path()) === '/', await path())
  await tap(add)
  await S.evaluate(`history.back()`)
  await sleep(600)
  S.check('Back closes it, and stays on the page', !(await menu()) && (await path()) === '/', await path())
  await tap(add)
  await S.clickText('Income')
  await sleep(1200)
  S.check('a pick goes where it says', (await path()) === '/inflow', await path())
  await S.evaluate(`history.back()`)
  await sleep(900)
  S.check('and Back from there is Home, with no menu', !(await menu()) && (await path()) === '/', await path())

  // ── A folder, held ──
  await S.goto(`${APP}/notes`, 600)
  const FOLDER = '[aria-label="Folders"] button:nth-of-type(2)'
  await S.until(`document.querySelector('${FOLDER}')`, 30000)
  await sleep(900)
  const chip = await at(FOLDER)
  await touch('touchStart', chip)
  await sleep(900)
  await touch('touchEnd', chip)
  await sleep(500)
  m = await menu()
  S.check('a folder held opens its menu, still there after the release', m?.items[0] === 'Rename folder', m?.items)
  await S.shot(`menus-folder-${W}.png`)

  // ── Recurring's +: what it is, then the form ──
  for (const [pick, to, title] of [
    ['Bill', '/recurring/new', 'New bill'],
    ['Income', '/recurring/new?type=income', 'New income'],
    ['Transfer', '/recurring/new?type=transfer', 'New transfer'],
  ]) {
    await S.goto(`${APP}/recurring`, 600)
    await S.until(`document.querySelector('[aria-label="New recurring"]')`, 30000)
    await sleep(900)
    await S.evaluate(`document.querySelector('[aria-label="New recurring"]').click()`)
    await S.until(`document.querySelectorAll('[role="menuitem"]').length === 3`, 4000)
    await sleep(300)
    m = await menu()
    if (pick === 'Bill') {
      S.check('the + on Recurring asks what it is', m?.items.join() === 'Bill,Income,Transfer' && m.shown, m?.items)
      await S.shot(`menus-recurring-${W}.png`)
    }
    await S.evaluate(
      `[...document.querySelectorAll('[role="menuitem"]')].find(b => b.textContent.trim() === '${pick}').click()`,
    )
    await S.until(`document.querySelector('h1')?.textContent.trim() === '${title}'`, 8000)
    const got = await S.evaluate(
      `JSON.stringify([location.pathname + location.search, document.querySelector('h1')?.textContent.trim(), [...document.querySelectorAll('main [role="radiogroup"], main [role="tablist"]')].filter(g => [...g.children].some(c => c.textContent.trim() === 'Transfer')).length])`,
    )
    S.check(`${pick} opens its own form, with nothing over the amount`, got === JSON.stringify([to, title, 0]), got)
  }

  // ── Custom dates ──
  await S.goto(`${APP}/transactions`, 600)
  await S.until(`document.querySelector('[aria-label="Switch to calendar view"]')`, 30000)
  await sleep(900)
  const press = text =>
    S.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}).click()`,
    )
  await press('Filter')
  await S.until(`document.querySelector('.sheet-panel')?.innerText.includes('Custom…')`, 8000)
  await sleep(500)
  await press('Custom…')
  await S.until(`document.querySelector('.sheet-panel [data-day]')`, 8000)
  await sleep(300)
  const day = n =>
    S.evaluate(
      `(() => { const d = [...document.querySelectorAll('.sheet-panel [data-day]')].find(b => b.dataset.day.endsWith('-${n}')); d.click(); return d.dataset.day })()`,
    )
  await day('19')
  await sleep(300)
  const one = await S.evaluate(`document.querySelector('.sheet-panel').innerText`)
  S.check('after the first day it asks for the last', /Pick the last day/.test(one))
  await day('08')
  await sleep(400)
  const both = await S.evaluate(`document.querySelector('.sheet-panel').innerText`)
  S.check('an earlier second day turns the range round', /\w+ 8 to \w+ 19/.test(both) && /12 days/.test(both))
  S.check(
    'every day between is in it',
    (await S.evaluate(`document.querySelectorAll('.sheet-panel [data-day][aria-pressed="true"]').length`)) === 12,
  )
  await S.shot(`menus-range-${W}.png`)
  const errors = S.consoleLog.filter(l => /error|exception/i.test(l.type) && !/Supabase/.test(l.text))
  S.check('no errors in the console', !errors.length, errors[0]?.text.slice(0, 200))
} finally {
  await S.close()
}
