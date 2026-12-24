// Tags and trips. `PART=form` types them, taps them and takes them off on the
// add forms, before, during and after a trip's dates; the other parts are the
// pages that read them. `quick` is the same words typed into quick log.
//   PART=form THEME=dark node dev/qa/tags.mjs
import { APP, session, sleep } from './harness.mjs'

const THEME = process.env.THEME ?? 'dark'
const PARTS = (process.env.PART ?? 'form,quick,pick,page,insights,web').split(',')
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

/** Each part starts from the sample ledger, with nothing tagged and the phone's screen. */
let seeded = false
const fresh = async () => {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 851, deviceScaleFactor: 1, mobile: true })
  // The sample won't load over entries that are not its own, and this check's are not.
  if (seeded) await db(`await db.transactions.clear(); await db.trips.clear()`)
  seeded = true
  await s.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await s.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  await s.evaluate(
    `localStorage.setItem('spendr-view-mode', 'phone'); localStorage.setItem('spendr-theme', '${THEME === 'light' ? 'light' : 'dark'}'); localStorage.setItem('spendr-style', '${THEME === 'black' ? 'flat' : 'vivid'}')`,
  )
}

if (PARTS.includes('form')) {
  await fresh()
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

/** Where an element is, to put a finger or a mouse on it. */
const at = expr =>
  s.evaluate(
    `(() => { const e = ${expr}; if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })()`,
  )
const holdOn = async expr => {
  const p = await at(expr)
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] })
  await sleep(700)
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await sleep(500)
}
const row = name =>
  `[...document.querySelectorAll('button')].find(b => b.textContent.includes(${JSON.stringify(name)}))`
const title = () => s.evaluate(`document.querySelector('h1')?.textContent`)
const button = name =>
  `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === '${name}' && !b.disabled)`
const toast = () => s.evaluate(`document.querySelector('.toast-host')?.innerText ?? ''`)
/** Three purchases a day apart, and a transfer, all today and yesterday. */
const purchases = () =>
  db(`
    const cash = await db.accounts.where('name').equals('Cash').first() ?? await db.accounts.toCollection().first();
    const base = { type: 'expense', account: cash.name, accountId: cash.id, category: 'Food', synced: 0 };
    const now = Date.now();
    const rows = [['Bus fare', 480], ['Strawberry taho', 120], ['Session Road dinner', 940]].map(([description, amount], i) => ({ ...base, description, amount, date: new Date(now - i * 60000).toISOString() }));
    rows.push({ type: 'transfer', description: 'To savings', amount: 500, fromAccount: cash.name, toAccount: 'Maya Savings', date: new Date(now - 240000).toISOString(), synced: 0 });
    await db.transactions.bulkAdd(rows); return rows.length`)
const tagsOf = name =>
  db(`return (await db.transactions.filter(t => t.description === '${name}').last())?.tags?.join() ?? null`)

if (PARTS.includes('pick')) {
  await fresh()
  await purchases()
  await s.goto(APP + '/transactions', 1500)
  await s.until(row('Bus fare'))
  const before = await s.evaluate(`${row('Bus fare')}.getBoundingClientRect().height`)
  await holdOn(row('Strawberry taho'))
  s.check('holding a row picks it', (await title()) === '1 selected', await title())
  s.check('and does not open it', !(await s.evaluate(`!!document.querySelector('[role=dialog]')`)))
  await click(row('Session Road'))
  await click(row('Bus fare'))
  await sleep(300)
  s.check('taps pick more', (await title()) === '3 selected', await title())
  s.check(
    'rows are as tall as they were',
    (await s.evaluate(`${row('Bus fare')}.getBoundingClientRect().height`)) === before,
  )
  await s.shot(`tags-pick-${THEME}.png`)
  await click(row('To savings'))
  await sleep(200)
  await click(button('Tag'))
  await sleep(700)
  await s.shot(`tags-pick-sheet-${THEME}.png`)
  const words = await s.evaluate(`document.querySelector('[role=dialog]')?.innerText ?? ''`)
  s.check(
    'the sheet says how many, and what is left out',
    /Tag 3 expenses/.test(words) && /One transfer is left out/.test(words),
    words.slice(0, 90),
  )
  await s.evaluate(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'gifts').focus()`)
  await type('baguio')
  await press('Enter', 'Enter', 13)
  await click(button('Save'))
  await sleep(900)
  s.check(
    'all three have it',
    (await tagsOf('Bus fare')) === 'baguio' && (await tagsOf('Session Road dinner')) === 'baguio',
  )
  s.check('the transfer does not', (await tagsOf('To savings')) === null)
  s.check(
    'it says so, and picking has ended',
    /3 tagged #baguio/.test(await toast()) && (await title()) === 'Transactions',
    await toast(),
  )
  await click(`[...document.querySelectorAll('.toast-host button')].find(b => /Undo/.test(b.textContent))`)
  await sleep(700)
  s.check('Undo takes it back off', (await tagsOf('Bus fare')) === null)

  await click(`document.querySelector('[aria-label="Select transactions"]')`)
  await sleep(300)
  s.check('the button starts it with none', (await title()) === 'Select transactions')
  s.check(
    'and nothing to press yet',
    await s.evaluate(`[...document.querySelectorAll('[role=toolbar] button')].every(b => b.disabled)`),
  )
  await s.evaluate('history.back()')
  await sleep(500)
  s.check('Back ends it, on the same page', (await title()) === 'Transactions')

  // One row's own details.
  await click(row('Strawberry taho'))
  await sleep(800)
  await click(`document.querySelector('[role=dialog] [aria-label="Add a tag"]')`)
  await sleep(800)
  await s.evaluate(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'gifts').focus()`)
  await type('baguio')
  await press('Enter', 'Enter', 13)
  await s.shot(`tags-detail-sheet-${THEME}.png`)
  await click(button('Save'))
  await sleep(900)
  s.check(
    'one tagged from its details, shown there',
    (await tagsOf('Strawberry taho')) === 'baguio' &&
      (await s.evaluate(`!!document.querySelector('[aria-label="Tags: baguio"]')`)),
  )
  await s.shot(`tags-detail-${THEME}.png`)
}

/** A trip on now with a budget, some of its spending tagged and some not. */
const trip = async () => {
  await purchases()
  await db(`const m = await import('/src/db/tags.ts');
    const rows = await db.transactions.filter(t => ['Bus fare', 'Session Road dinner'].includes(t.description)).toArray();
    await m.saveTrip('baguio', { start: '${DAY(-1)}', end: '${DAY(1)}', budget: 6000 });
    await m.changeTags(rows, { add: ['baguio'] });
    await m.changeTags(await db.transactions.orderBy('date').reverse().filter(t => t.description === 'Uniqlo').limit(2).toArray(), { add: ['gifts'] })`)
}
const text = () => s.evaluate('document.body.innerText')

if (PARTS.includes('page')) {
  await fresh()
  await s.goto(APP + '/budget', 1500)
  await s.until(`/Plan a trip/.test(document.body.innerText)`, 15000)
  await s.evaluate(
    `[...document.querySelectorAll('button')].find(b => /Plan a trip/.test(b.textContent)).scrollIntoView({ block: 'center' })`,
  )
  await sleep(300)
  await s.shot(`tags-budget-none-${THEME}.png`)
  await trip()
  await sleep(500)
  await s.evaluate(`document.querySelector('a[href="/tags/baguio"]').scrollIntoView({ block: 'center' })`)
  await sleep(700)
  await s.shot(`tags-budget-${THEME}.png`)
  s.check('Budget lists it with what is left', /₱4,580\.00 left/.test(await text()))
  await click(`document.querySelector('a[href="/tags/baguio"]')`)
  await sleep(1200)
  const page = await text()
  s.check(
    'its page says the same',
    /₱4,580\.00 left/.test(page) && /₱1,420\.00 of ₱6,000\.00/.test(page),
    page.slice(0, 160).replace(/\n+/g, ' | '),
  )
  s.check('and what is left a day', /a day for 2 more days/.test(page))
  await s.shot(`tags-page-${THEME}.png`)
  await click(button('Add past ones'))
  await s.until(`document.querySelector('[role=dialog]')`)
  await sleep(800)
  await s.shot(`tags-missed-${THEME}.png`)
  const offered = await s.evaluate(`document.querySelector('[role=dialog]').innerText`)
  s.check(
    'offers what was spent on those days, not what is tagged',
    /Strawberry taho/.test(offered) && !/Bus fare|To savings/.test(offered),
  )
  await click(`[...document.querySelectorAll('[role=dialog] button')].find(b => /^Add \\d/.test(b.textContent.trim()))`)
  await sleep(900)
  s.check('and adds them', (await tagsOf('Strawberry taho')) === 'baguio')

  await click(button('Edit'))
  await sleep(800)
  await s.shot(`tags-edit-${THEME}.png`)
  await s.typeInto('[role=dialog] input[placeholder="baguio"]', 'Sagada 2026')
  await click(button('Save changes'))
  await sleep(1500)
  s.check(
    'renamed, the page follows',
    (await s.evaluate('location.pathname')) === '/tags/sagada-2026' && (await tagsOf('Bus fare')) === 'sagada-2026',
    await s.evaluate('location.pathname'),
  )
  await click(button('Edit'))
  await sleep(800)
  await click(button('Delete'))
  await sleep(1200)
  s.check(
    'deleted, its expenses stay',
    (await tagsOf('Bus fare')) === null &&
      (await db(`return db.trips.count()`)) === 0 &&
      (await s.evaluate('location.pathname')) === '/budget',
    await s.evaluate('location.pathname'),
  )
  await click(`[...document.querySelectorAll('.toast-host button')].find(b => /Undo/.test(b.textContent))`)
  await sleep(900)
  s.check(
    'Undo brings it all back',
    (await tagsOf('Bus fare')) === 'sagada-2026' && (await db(`return db.trips.count()`)) === 1,
  )

  // Found again in the ledger.
  await s.goto(APP + '/transactions', 1500)
  await s.until(`/Bus fare/.test(document.body.innerText)`, 15000)
  await s.typeInto('input[enterkeyhint="search"]', '#saga')
  await sleep(900)
  const found = await text()
  s.check(
    '#saga finds the tag and what has it',
    /#sagada-2026/.test(found) && /Bus fare/.test(found) && !/To savings/.test(found),
  )
  await s.shot(`tags-search-${THEME}.png`)
  await s.evaluate(`document.querySelector('[aria-label="Clear search"]')?.click()`)
  await sleep(300)
  await click(`[...document.querySelectorAll('button')].find(b => /^Filter/.test(b.textContent.trim()))`)
  await sleep(800)
  await s.evaluate(
    `[...document.querySelectorAll('[role=dialog] button')].find(b => b.textContent === '#gifts').click()`,
  )
  await sleep(500)
  await s.shot(`tags-filter-${THEME}.png`)
  await click(
    `[...document.querySelectorAll('[role=dialog] button')].find(b => /^Show 2 transactions/.test(b.textContent.trim()))`,
  )
  await sleep(700)
  s.check('the filter leaves only its own', /#gifts/.test(await text()) && !/Bus fare/.test(await text()))
}

// The computer: Budget, the page, the Tag menu on ticked rows, the filter and the palette.
if (PARTS.includes('web')) {
  await fresh()
  await trip()
  await s.evaluate(`localStorage.setItem('spendr-view-mode', 'desktop')`)
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await s.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await s.goto(APP + '/budget', 1500)
  await s.until(`document.querySelector('a[href="/tags/baguio"]')`, 15000)
  await sleep(700)
  await s.shot(`tags-web-budget-${THEME}.png`)
  s.check('Budget lists it', /₱4,580\.00 left/.test(await text()))
  await click(`document.querySelector('a[href="/tags/baguio"]')`)
  await s.until(`/Where it went/.test(document.body.innerText)`, 15000)
  await sleep(900)
  await s.shot(`tags-web-page-${THEME}.png`)
  const page = await text()
  s.check('its page adds up', /₱1,420\.00/.test(page) && /₱4,580\.00/.test(page) && /24% of its budget/.test(page))
  await click(button('Edit'))
  await sleep(800)
  await s.shot(`tags-web-edit-${THEME}.png`)
  await press('Escape', 'Escape', 27)
  await sleep(600)

  await s.goto(APP + '/transactions', 1500)
  await s.until(`/Strawberry taho/.test(document.body.innerText)`, 15000)
  await sleep(500)
  await s.evaluate(`[...document.querySelectorAll('tbody tr')].filter(r => /Strawberry|Jollibee/.test(r.textContent)).slice(0, 2)
    .forEach(r => r.querySelector('input[type=checkbox], [role=checkbox]').click())`)
  await sleep(500)
  await click(button('Tag'))
  await sleep(500)
  await s.shot(`tags-web-menu-${THEME}.png`)
  await click(
    `[...document.querySelectorAll('[role=menu] [role^=menuitem], [role=menu] button')].find(b => /baguio/.test(b.textContent))`,
  )
  await sleep(900)
  s.check('the Tag menu tags what is ticked', (await tagsOf('Strawberry taho')) === 'baguio')
  await click(`document.querySelector('[aria-label="Clear selection"]')`)
  await sleep(400)
  await click(button('All tags'))
  await sleep(500)
  await click(
    `[...document.querySelectorAll('[role=menu] [role^=menuitem], [role=menu] button')].find(b => /gifts/.test(b.textContent))`,
  )
  await sleep(900)
  await s.shot(`tags-web-filter-${THEME}.png`)
  const rows = await s.evaluate(`[...document.querySelectorAll('tbody tr')].map(r => r.innerText).join('|')`)
  s.check('the filter leaves only its own', /Uniqlo/.test(rows) && !/Bus fare/.test(rows))
}

// Insights by tag, in both layouts.
if (PARTS.includes('insights')) {
  await fresh()
  await trip()
  await s.goto(APP + '/insights', 1500)
  await s.until(`[...document.querySelectorAll('[role=radio]')].some(b => b.textContent === 'Tags')`, 15000)
  await sleep(600)
  await s.evaluate(
    `[...document.querySelectorAll('[role=radio]')].find(b => b.textContent === 'Tags').scrollIntoView({ block: 'center' })`,
  )
  await sleep(300)
  await s.shot(`tags-insights-cat-${THEME}.png`)
  await click(`[...document.querySelectorAll('[role=radio]')].find(b => b.textContent === 'Tags')`)
  await sleep(500)
  await s.shot(`tags-insights-${THEME}.png`)
  s.check('Insights breaks down by tag', /#baguio\s*₱1,420\.00/.test(await text()))
  await s.evaluate(`localStorage.setItem('spendr-view-mode', 'desktop')`)
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  for (const [path, name] of [
    ['/insights', 'overview'],
    ['/insights/spending', 'spending'],
  ]) {
    await s.goto(APP + path, 1500)
    await s.until(button('Tags'), 15000)
    await click(button('Tags'))
    await sleep(700)
    await s.evaluate(`(${button('Tags')}).scrollIntoView({ block: 'center' })`)
    await sleep(300)
    s.check(`and on the computer's ${name}`, /#baguio/.test(await text()) && /₱1,420\.00/.test(await text()))
    await s.shot(`tags-web-insights-${name}-${THEME}.png`)
  }
}

// Typed into quick log, and what the add form does with them.
if (PARTS.includes('quick')) {
  await fresh()
  await trip()
  const LOG = `document.querySelector('[aria-label="Quick log"][role=dialog]')`
  const words = () => s.evaluate(`${LOG}?.innerText.replace(/\\s+/g, ' ') ?? ''`)
  const openLog = async () => {
    await s.goto(APP + '/?log=quick', 1200)
    await s.until(`document.activeElement?.getAttribute('aria-label') === 'Quick log'`, 8000)
  }
  await openLog()
  await type('taho 60 cash')
  const known = await words()
  s.check('the trip that is on shows before it is logged', /#baguio/.test(known), known)
  await s.shot(`tags-quick-trip-${THEME}.png`)
  await type(' #gi')
  s.check(
    'typing # offers one you have',
    await s.until(`[...${LOG}.querySelectorAll('button')].some(b => b.textContent === '#gifts')`, 2000),
  )
  await s.shot(`tags-quick-typing-${THEME}.png`)
  await click(`[...${LOG}.querySelectorAll('button')].find(b => b.textContent === '#gifts')`)
  await sleep(300)
  const field = await s.evaluate(`${LOG}.querySelector('input').value`)
  s.check(
    'picking it finishes the word, and the caret stays',
    field === 'taho 60 cash #gifts ' && (await s.evaluate(`document.activeElement === ${LOG}.querySelector('input')`)),
    field,
  )
  await s.shot(`tags-quick-${THEME}.png`)
  await press('Enter', 'Enter', 13)
  await s.until(DESC, 8000)
  await sleep(700)
  const form = await s.evaluate(`document.querySelector('[aria-label^="Tags: "]')?.getAttribute('aria-label') ?? null`)
  s.check(
    'the form has both, and neither is in the name',
    /gifts/.test(form ?? '') && /baguio/.test(form ?? '') && !/#/.test(await value()),
    `${form} / ${await value()}`,
  )
  await s.shot(`tags-quick-form-${THEME}.png`)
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
