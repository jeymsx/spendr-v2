// Ask Spendr: what it says, what its buttons do, and the way back from each.
//   PART=phone THEME=dark node dev/qa/ask.mjs
//   THEME=black is Lights out
import { APP, session, sleep } from './harness.mjs'

const THEME = process.env.THEME ?? 'dark'
const PARTS = (process.env.PART ?? 'phone,web').split(',')

const s = await session()
const db = work => s.evaluate(`(async () => { const { default: db } = await import('/src/db/db.ts'); ${work} })()`)
const type = async words => {
  await s.evaluate(`document.querySelector('textarea[aria-label="Ask Spendr"]').focus()`)
  for (const c of words) {
    await s.send('Input.insertText', { text: c })
    await sleep(12)
  }
  await sleep(120)
}
const enter = async () => {
  for (const kind of ['rawKeyDown', 'char', 'keyUp'])
    await s.send('Input.dispatchKeyEvent', {
      type: kind,
      key: 'Enter',
      code: 'Enter',
      text: '\r',
      windowsVirtualKeyCode: 13,
    })
}
/** The last answer's words, once there is one. */
const answers = () => s.evaluate(`document.querySelectorAll('[role=log] .flex-col.gap-3').length`)
const answer = () => s.evaluate(`[...document.querySelectorAll('[role=log] .flex-col.gap-3')].at(-1)?.innerText ?? ''`)
const ask = async q => {
  const n = await answers()
  await type(q)
  await enter()
  await s.until(`document.querySelectorAll('[role=log] .flex-col.gap-3').length > ${n ?? 0}`, 8000)
  await sleep(700)
  return answer()
}
const press = async name => {
  const hit = await s.evaluate(
    `(() => { const b = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === ${JSON.stringify(name)} && !b.disabled).at(-1); b?.click(); return !!b })()`,
  )
  await sleep(900)
  return hit
}

let seeded = false
const fresh = async (width, height, mode) => {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: mode === 'phone' })
  if (seeded) await db(`await db.transactions.clear(); await db.trips.clear()`)
  seeded = true
  await s.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await s.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  await s.evaluate(
    `localStorage.setItem('spendr-view-mode', '${mode}'); localStorage.setItem('spendr-theme', '${THEME === 'light' ? 'light' : 'dark'}'); localStorage.setItem('spendr-style', '${THEME === 'black' ? 'flat' : 'vivid'}'); localStorage.removeItem('spendr-ask-open')`,
  )
}

if (PARTS.includes('phone')) {
  await fresh(393, 851, 'phone')
  await s.goto(APP + '/', 2500)
  s.check('Home has a way in', await s.until(`document.querySelector('a[href="/ask"]')`, 20000))
  await s.goto(APP + '/ask', 500)
  await s.until(`document.querySelector('.ask-page')`, 20000)
  await sleep(1500)
  await s.shot(`ask-hello-${THEME}.png`)
  s.check('it greets by name', /Hey \w+!/.test(await s.evaluate(`document.querySelector('.ask-hello')?.textContent`)))
  const left = await ask('How much do I have left?')
  s.check('what is left', /₱[\d,]+/.test(left), left.slice(0, 160))
  await s.shot(`ask-left-${THEME}.png`)
  const buy = await ask('Can I buy shoes for 4,500?')
  s.check('a purchase', /₱/.test(buy), buy.slice(0, 200))
  await s.shot(`ask-buy-${THEME}.png`)
  const limits = await ask('Is my budget realistic?')
  s.check('the budget', /₱/.test(limits), limits.slice(0, 240))
  await s.shot(`ask-limits-${THEME}.png`)
  const budgets = () => db(`return (await db.categories.toArray()).map(c => c.name + c.budget).join()`)
  const before = await budgets()
  await s.evaluate(`[...document.querySelectorAll('[role=checkbox]')][0].click()`)
  await sleep(200)
  const many = await s.evaluate(
    `[...document.querySelectorAll('button')].filter(b => /^Make th/.test(b.textContent)).at(-1)?.textContent`,
  )
  await press(many)
  s.check('ticked limits change together', (await budgets()) !== before, String(many))
  await s.shot(`ask-changed-${THEME}.png`)
  await press('Undo')
  s.check('and all go back', (await budgets()) === before)
  const wishes = () => db(`return db.wishes.count()`)
  const w = await wishes()
  await press('Add')
  s.check('the purchase goes on the wishlist', (await wishes()) === w + 1)
  await press('Undo')
  s.check('and comes off it', (await wishes()) === w)
  const n = await db(`return db.transactions.count()`)
  const log = await ask('grab 250 and kape 180 cash')
  s.check('two things to log', /250/.test(log) && /180/.test(log), log.slice(0, 200))
  await s.shot(`ask-log-${THEME}.png`)
  const did = await s.evaluate(
    `(() => { const b = [...document.querySelectorAll('button')].filter(b => /^Log /.test(b.textContent.trim())).at(-1); b?.click(); return b?.textContent })()`,
  )
  await sleep(1200)
  s.check('one button logs both', (await db(`return db.transactions.count()`)) === n + 2, String(did))
  await s.shot(`ask-logged-${THEME}.png`)
  await press('Undo')
  s.check('and Undo takes them back', (await db(`return db.transactions.count()`)) === n)
  await ask('parking 50 100')
  await s.shot(`ask-unsure-${THEME}.png`)
  await press('Check before logging')
  await s.shot(`ask-check-${THEME}.png`)
  s.check('what is unclear opens the list', await s.evaluate(`!!document.querySelector('[role=dialog]')`))
  await s.send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  })
  await sleep(700)
  const lost = await ask('ano ang kapalaran ko ngayong taon')
  await s.shot(`ask-lost-${THEME}.png`)
  s.check('what it cannot read, it says so', /get that one|can’t answer/.test(lost), lost.slice(0, 160))
  const trip = await ask('Baguio trip Jan 9 to 12, budget 6000')
  s.check('a trip', /Baguio/.test(trip), trip.slice(0, 240))
  await s.shot(`ask-trip-${THEME}.png`)
}

if (PARTS.includes('web')) {
  await fresh(1440, 900, 'desktop')
  await s.goto(APP + '/', 1000)
  await s.until(`document.querySelector('.d-nav-ask')`, 30000)
  await sleep(1500)
  await s.evaluate(`document.querySelector('.d-nav-ask').click()`)
  await s.until(`document.querySelector('.ask-pane')`, 8000)
  await sleep(1200)
  await s.shot(`ask-web-hello-${THEME}.png`)
  const buy = await ask('Can I buy shoes for 4,500?')
  s.check('the pane answers', /₱/.test(buy), buy.slice(0, 200))
  await ask('Is my budget realistic?')
  await s.shot(`ask-web-${THEME}.png`)
  await s.goto(APP + '/transactions', 500)
  await s.until(`document.querySelector('.ask-pane')`, 12000).catch(() => {})
  s.check('and stays from page to page', await s.evaluate(`!!document.querySelector('.ask-pane')`))
}

const errors = s.consoleLog.filter(e => e.type === 'error' || e.level === 'error')
s.check(
  'nothing in the console',
  errors.length === 0,
  errors
    .slice(0, 3)
    .map(e => (e.text ?? '').slice(0, 200))
    .join(' | '),
)
await s.close()
