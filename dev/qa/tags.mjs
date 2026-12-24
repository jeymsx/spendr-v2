// Tags and trips. `PART=form` types them, taps them and takes them off on the
// add forms, before, during and after a trip's dates; the other parts are the
// pages that read them.
//   PART=form THEME=dark node dev/qa/tags.mjs
import { APP, session, sleep } from './harness.mjs'

const THEME = process.env.THEME ?? 'dark'
const PARTS = (process.env.PART ?? 'form').split(',')
const DAY = n => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const s = await session()
const db = work => s.evaluate(`(async () => { const { default: db } = await import('/src/db/db.ts'); ${work} })()`)
const last = () => db(`const r = await db.transactions.orderBy('id').last(); return { ...r }`)
/** Real key presses into whatever has the caret, one letter at a time, as a person types. */
const type = async words => {
  for (const c of words) {
    await s.send('Input.insertText', { text: c })
    await sleep(35)
  }
  await sleep(150)
}
const press = async (key, code = key, n = 0) => {
  for (const kind of ['rawKeyDown', 'keyUp'])
    await s.send('Input.dispatchKeyEvent', { type: kind, key, code, windowsVirtualKeyCode: n })
  await sleep(150)
}
const DESC = `document.querySelector('input[placeholder="Optional"]')`
const value = () => s.evaluate(`${DESC}.value`)
const pill = () => s.evaluate(`document.querySelector('[aria-label^="Tags: "]')?.textContent ?? null`)
const click = expr => s.evaluate(`(() => { const e = ${expr}; e?.click(); return !!e })()`)
/** How far Account sits below Description: typing scrolls the page, which is not the form moving. */
const gap = () =>
  s.evaluate(`(() => {
    const top = t => [...document.querySelectorAll('p,label,span')].find(e => e.textContent === t).getBoundingClientRect().top
    return Math.round(top('Account') - top('Description')) })()`)
const open = async path => {
  await s.goto(APP + path, 1200)
  await s.until(DESC)
  // The amount takes the caret a moment after the form opens; typing before that is typing over it.
  await s.until(`document.activeElement?.getAttribute('aria-label') === 'Amount'`, 3000)
}
const amount = async n => {
  await s.typeInto('input[aria-label="Amount"]', String(n))
  await sleep(100)
}
const pick = async (category, account) => {
  await s.clickText(category)
  await sleep(150)
  if (!(await s.clickText('Choose')))
    await click(`[...document.querySelectorAll('button')].find(b => /Select account|Change/.test(b.textContent))`)
  await sleep(700)
  await s.clickText(account)
  await sleep(800)
}
const save = async () => {
  await click(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Review')`)
  await sleep(800)
  await click(
    `[...document.querySelectorAll('button')].filter(b => /^(Confirm|Save)/.test(b.textContent.trim())).at(-1)`,
  )
  await sleep(1200)
}

await s.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
await s.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
await s.evaluate(`localStorage.setItem('spendr-view-mode', 'phone'); localStorage.setItem('spendr-theme', '${THEME}')`)

if (PARTS.includes('form')) {
  await open('/expense')
  s.check('a new expense has a # and no tag', (await pill()) === null)
  await amount(120)
  const apart = await gap()
  await s.evaluate(`${DESC}.focus()`)
  await type('Strawberry taho #bag')
  const options = await s.evaluate(`[...document.querySelectorAll('[role=option]')].map(e => e.textContent)`)
  s.check('typing # offers the new tag', options.join() === '#bagNew tag', options.join())
  await s.shot(`tags-typing-${THEME}.png`)
  s.check('nothing on the form moves for the list', (await gap()) === apart)
  await type('uio ')
  s.check(
    'a space ends it: it is the tag, and out of the name',
    (await pill()) === '#baguio' && (await value()) === 'Strawberry taho ',
    `${await pill()} / ${await value()}`,
  )
  await pick('Food', 'Cash')
  await s.shot(`tags-form-${THEME}.png`)
  s.check('nor for the tag', (await gap()) === apart)
  await save()
  const a = await last()
  s.check(
    'saved with it, and in the limits',
    a.description === 'Strawberry taho' && a.tags?.join() === 'baguio' && !a.outsideLimits,
    JSON.stringify([a.description, a.tags, a.outsideLimits]),
  )

  await open('/expense')
  await s.evaluate(`${DESC}.focus()`)
  await type('Order #1042 ')
  s.check(
    'a number is not a tag',
    (await pill()) === null && (await value()) === 'Order #1042 ',
    JSON.stringify([await pill(), await value()]),
  )
  await type('#b')
  await press('Enter', 'Enter', 13)
  s.check('Enter picks the one you have', (await pill()) === '#baguio', String(await pill()))
  await click(`document.querySelector('[aria-label="Remove baguio"]')`)
  await sleep(150)
  s.check('its × takes it off', (await pill()) === null)

  await click(`document.querySelector('[aria-label="Add a tag"]')`)
  await sleep(700)
  await s.shot(`tags-sheet-${THEME}.png`)
  await s.evaluate(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'gifts').focus()`)
  await type('Mama’s birthday')
  await s.shot(`tags-sheet-new-${THEME}.png`)
  await press('Enter', 'Enter', 13)
  await s.clickText('#baguio')
  await sleep(200)
  await s.shot(`tags-sheet-on-${THEME}.png`)
  await s.clickText('Done')
  await sleep(700)
  s.check('two from the sheet', (await pill()) === '#mamas-birthday+1', String(await pill()))
  await s.shot(`tags-two-${THEME}.png`)

  // A trip that is on now, made as the tag page makes it.
  await s.evaluate(
    `import('/src/db/tags.ts').then(m => m.saveTrip('baguio', { start: '${DAY(-1)}', end: '${DAY(1)}', budget: 6000 }))`,
  )
  const again = await db(
    `return (await db.transactions.filter(t => !!t.tags?.includes('baguio')).toArray()).map(t => t.outsideLimits)`,
  )
  s.check('with dates, what it holds leaves the limits', again.length === 1 && again[0] === true, JSON.stringify(again))
  await open('/expense')
  s.check('during it, a new expense starts with it', (await pill()) === '#baguio', String(await pill()))
  await click(`document.querySelector('[aria-label="Add a tag"], [aria-label^="Tags: "]')`)
  await sleep(700)
  await s.shot(`tags-sheet-now-${THEME}.png`)
  await s.clickText('Done')
  await sleep(600)
  await click(`document.querySelector('[aria-label="Remove baguio"]')`)
  await amount(75)
  await pick('Food', 'Cash')
  s.check('taken off, it stays off', (await pill()) === null)
  await save()
  const b = await last()
  s.check('and is saved without it', b.amount === 75 && !b.tags && !b.outsideLimits, JSON.stringify([b.amount, b.tags]))

  await open('/expense')
  await amount(1800)
  await pick('Food', 'Cash')
  await save()
  const c = await last()
  s.check(
    'left on, it is saved outside the limits',
    c.amount === 1800 && c.tags?.join() === 'baguio' && c.outsideLimits === true,
    JSON.stringify([c.amount, c.tags, c.outsideLimits]),
  )

  await open('/inflow')
  s.check('money in starts with none', (await pill()) === null)
}

const errors = s.consoleLog.filter(
  l => l.type === 'exception' || (l.type === 'error' && !/WebSocket|ERR_|Failed to load|supabase/i.test(l.text)),
)
s.check(
  'no errors',
  errors.length === 0,
  errors
    .slice(0, 3)
    .map(e => e.text.slice(0, 200))
    .join(' | '),
)
await s.close()
