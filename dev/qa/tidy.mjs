// Tidy entries: what it lists, that a tap is needed, that Undo puts back exactly what was there,
// and that "Leave these" is remembered.
//   PART=phone,web THEME=light|dark|black node dev/qa/tidy.mjs
//   THEME=black is Lights out
import { APP, session, sleep } from './harness.mjs'

const THEME = process.env.THEME ?? 'dark'
const PARTS = (process.env.PART ?? 'phone,web').split(',')

const s = await session()
const db = work => s.evaluate(`(async () => { const { default: db } = await import('/src/db/db.ts'); ${work} })()`)

const LONG = 'Mang Inasal SM City North EDSA The Block Food Court'
/** What is wrong in each ledger, on top of what is right. [name, category, amount, how many] */
const LEDGERS = {
  some: [
    ['Jollibee', 'Food', 185, 14],
    ['Jollibee', 'Others', 199, 2],
    ['Jolibee', 'Food', 210, 1],
    ['Grab', 'Transpo', 240, 12],
    ['GRAB', 'Transpo', 260, 2],
    ['Grab', 'Shopping', 250, 1],
    ['Mercury Drug', 'Health', 320, 6],
    ['Mercury Drug', '', 410, 1],
    ['Office lunch', 'Food', 150, 6],
    ['Team lunch', 'Others', 480, 1],
    ['Grocery run', 'Food', 1850, 5],
  ],
  one: [
    ['Jollibee', 'Food', 185, 14],
    ['Jollibee', 'Others', 199, 1],
  ],
  long: [
    [LONG, 'Food', 185, 14],
    [LONG, 'Others', 1234567.89, 3],
    [LONG.toUpperCase(), 'Food', 185, 2],
    ['Grab', 'Transpo', 240, 12],
    ['Grab', 'Others', 250, 1],
  ],
  many: Array.from({ length: 48 }, (_, i) => {
    const name = 'Kiosk ' + String.fromCharCode(65 + (i % 26)) + String.fromCharCode(97 + ((i * 7) % 26)) + 'rista'
    return [
      [name, 'Food', 100 + i, 5],
      [name, 'Others', 100 + i, 1 + (i % 3)],
    ]
  }).flat(),
  tidy: [['Jollibee', 'Food', 185, 14]],
  empty: [],
}
const fill = rows =>
  db(`
    const now = Date.now()
    const account = (await db.accounts.toArray())[0].name
    const list = ${JSON.stringify(rows)}
    const out = []
    list.forEach(([description, category, amount, n], row) => {
      for (let i = 0; i < n; i++) {
        const at = new Date(now - (i * 6 + row + 2) * 86400000).toISOString()
        out.push({ type: 'expense', description, category, amount, account, date: at, synced: 1, updatedAt: at, txId: crypto.randomUUID() })
      }
    })
    await db.transactions.clear()
    await db.recurring.clear()
    await db.templates.clear()
    await db.meta.delete('tidyLeft')
    await db.transactions.bulkAdd(out)`)
/** The ledger without the marks every write leaves. */
const ledger = () =>
  db(`return JSON.stringify((await db.transactions.toArray()).map(({ updatedAt, synced, ...t }) => t))`)
const balances = () => db(`return JSON.stringify(await db.balances.toArray())`)
const page = () => s.evaluate(`document.querySelector('main, .page-header')?.ownerDocument.body.innerText ?? ''`)
const press = async name => {
  const hit = await s.evaluate(
    `(() => { const b = [...document.querySelectorAll('button')].filter(b => b.textContent.trim().startsWith(${JSON.stringify(name)}) && !b.disabled).at(-1); b?.click(); return !!b })()`,
  )
  await sleep(700)
  return hit
}
const fixButton = () =>
  s.evaluate(
    `[...document.querySelectorAll('button')].map(b => b.textContent.trim()).find(w => /^(Fix \\d|Pick at)/.test(w)) ?? ''`,
  )
/** Words that end in "…", or a page wider than the screen. Only a very long name may be shortened. */
const cut = () =>
  s.evaluate(`(() => {
    const out = []
    if (document.documentElement.scrollWidth > innerWidth) out.push('page is ' + document.documentElement.scrollWidth)
    for (const e of document.querySelectorAll('p, span, h1, h2, h3, button'))
      if (e.offsetParent && getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth && !/mang inasal/i.test(e.textContent))
        out.push(e.textContent)
    return out.join('; ')
  })()`)

const start = async (width, height, mode) => {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: mode === 'phone' })
  await s.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await s.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  await s.evaluate(
    `localStorage.setItem('spendr-view-mode', '${mode}'); localStorage.setItem('spendr-theme', '${THEME === 'light' ? 'light' : 'dark'}'); localStorage.setItem('spendr-style', '${THEME === 'black' ? 'flat' : 'vivid'}')`,
  )
}
const open = async (name, on) => {
  await fill(LEDGERS[name])
  await s.goto(APP + '/tidy', 500)
  await s.until(`/All tidy|Nothing to tidy|look closer/.test(document.body.innerText)`, 20000)
  await sleep(900)
  if (name === 'long') {
    await s.evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Mang'))?.click()`)
    await sleep(900)
    await s.shot(`tidy-${on}-long-sheet-${THEME}.png`)
    await press('Done')
  }
  if (name === 'many') {
    await s.evaluate(`[...document.querySelectorAll('[role=checkbox]')].at(-1).scrollIntoView({ block: 'center' })`)
    await sleep(500)
    await s.shot(`tidy-${on}-many-end-${THEME}.png`)
  }
  await s.shot(`tidy-${on}-${name}-${THEME}.png`)
  s.check(`${on}, ${name}: nothing is cut off`, !(await cut()), await cut())
}

async function run(on) {
  await open('some', on)
  const was = await ledger()
  const money = await balances()
  const words = await page()
  s.check(
    `${on}: it finds a stray category`,
    words.includes('Jollibee') && words.includes('No category'),
    words.slice(0, 300),
  )
  s.check(`${on}: and one in a real category`, words.includes('Shopping → Transpo'))
  s.check(`${on}: and a spelling`, words.includes('“GRAB”') && words.includes('“Jolibee”'))
  s.check(
    `${on}: a guess from a word is listed but not ticked`,
    await s.evaluate(
      `document.querySelector('[aria-label="Fix Team lunch"]')?.getAttribute('aria-checked') === 'false'`,
    ),
  )
  s.check(`${on}: nothing changed by opening it`, (await ledger()) === was)

  // One name's entries, looked at one by one.
  await s.evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Jollibee'))?.click()`)
  await s.until(`document.querySelector('[role=dialog] [role=checkbox]')`, 5000)
  await sleep(600)
  await s.shot(`tidy-${on}-sheet-${THEME}.png`)
  const before = await fixButton()
  await s.evaluate(`document.querySelector('[role=dialog] [role=checkbox]').click()`)
  await sleep(250)
  s.check(`${on}: one of them can be left out`, (await fixButton()) !== before, `${before} to ${await fixButton()}`)
  await s.evaluate(`document.querySelector('[role=dialog] [role=checkbox]').click()`)
  await sleep(250)
  s.check(`${on}: and put back in`, (await fixButton()) === before)
  await press('Done')

  const n = Number((await fixButton()).match(/\d+/)?.[0])
  await press('Fix ')
  const after = JSON.parse(await ledger())
  const changed = after.filter((t, i) => JSON.stringify(t) !== JSON.stringify(JSON.parse(was)[i]))
  s.check(`${on}: it changes as many as the button said`, changed.length === n, `${changed.length} of ${n}`)
  s.check(
    `${on}: no Jollibee is left in Others`,
    !after.some(t => t.description === 'Jollibee' && t.category === 'Others'),
  )
  s.check(`${on}: and none is misspelled`, !after.some(t => ['GRAB', 'Jolibee'].includes(t.description)))
  s.check(`${on}: no balance moved`, (await balances()) === money)
  s.check(
    `${on}: they are marked to sync`,
    (await db(`return (await db.transactions.toArray()).filter(t => !t.synced).length`)) === n,
  )
  await s.shot(`tidy-${on}-fixed-${THEME}.png`)
  await press('Undo')
  s.check(`${on}: one Undo puts back exactly what was there`, (await ledger()) === was)

  // Left alone, and still so after the app is opened again.
  await s.evaluate(
    `[...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Team lunch'))?.click()`,
  )
  await s.until(`document.querySelector('[role=dialog] [role=checkbox]')`, 5000)
  await sleep(400)
  await press('Leave it')
  s.check(`${on}: "Leave it" takes it off the list`, !(await page()).match(/^Team lunch$/m))
  await s.goto(APP + '/tidy', 500)
  await s.until(`/look closer/.test(document.body.innerText)`, 20000)
  await sleep(700)
  s.check(`${on}: and it stays off`, !(await page()).match(/^Team lunch$/m))
  s.check(`${on}: without touching the entry`, (await ledger()) === was)

  for (const name of ['one', 'long', 'many', 'tidy', 'empty']) await open(name, on)
}

if (PARTS.includes('phone')) {
  await start(393, 851, 'phone')
  await s.goto(APP + '/settings', 1500)
  s.check('phone: Settings has a row for it', await s.until(`/Tidy entries/.test(document.body.innerText)`, 40000))
  await s.evaluate(
    `[...document.querySelectorAll('p,span')].find(e => e.textContent === 'Tidy entries')?.scrollIntoView({ block: 'center' })`,
  )
  await sleep(300)
  await s.shot(`tidy-phone-settings-${THEME}.png`)
  await run('phone')
}
if (PARTS.includes('web')) {
  await start(1440, 900, 'desktop')
  await s.goto(APP + '/settings', 1500)
  s.check('web: Settings has a row for it', await s.until(`/Tidy entries/.test(document.body.innerText)`, 40000))
  await s.shot(`tidy-web-settings-${THEME}.png`)
  await run('web')
  s.check('web: it is a section of Settings', (await s.evaluate(`location.pathname`)) === '/settings/tidy')
}
await s.close()
process.exit()
