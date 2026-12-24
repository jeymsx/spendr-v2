// Left to spend on Home and the plan for a payday: pay that just came in is offered a plan once; half of a card, savings and a line of your own each move the number by what they say; saving it logs nothing; after that, spending in cash or on the card lowers the number and paying the card, the bill or the savings leaves it alone.
// PART=phone|desktop, W=width, THEME=light|dark, STYLE=vivid|flat.
import { session, sleep, APP } from './harness.mjs'

const PART = process.env.PART || 'phone'
const PHONE = PART === 'phone'
const W = Number(process.env.W || (PHONE ? 393 : 1440))
const THEME = process.env.THEME || 'dark'
const STYLE = process.env.STYLE || 'vivid'
const tag = `${PART}-${W}-${THEME}${STYLE === 'flat' ? '-flat' : ''}`
const S = await session()
const { check } = S

const dialog = `[...document.querySelectorAll('[role=dialog]')].at(-1)`
const dialogText = () => S.evaluate(`${dialog}?.innerText ?? ''`)
const shot = name => S.shot(`left-${name}-${tag}.png`)
/** Press the button in the top dialog (or on the page) whose words start with `label`. */
const press = async (label, where = `(${dialog} ?? document)`) => {
  const hit = await S.evaluate(
    `(() => { const b = [...${where}.querySelectorAll('button, a')].find(b => b.innerText.trim().startsWith(${JSON.stringify(label)})); b?.click(); return !!b })()`,
  )
  await sleep(700)
  return hit
}
const type = async (label, value) => {
  await S.evaluate(`(() => {
    const el = ${dialog}.querySelector('input[aria-label=${JSON.stringify(label)}], input[placeholder^=${JSON.stringify(label)}]')
    el.focus()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(value)})
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await sleep(250)
}
/** Anything in the top dialog, or on the page without one, whose words are cut off or past its edge. */
const cut = () =>
  S.evaluate(`(() => {
    const root = ${dialog} ?? document.getElementById('root')
    const w = document.documentElement.clientWidth
    const bad = [...root.querySelectorAll('p, span, button, h2, h3')].filter(e => {
      const r = e.getBoundingClientRect()
      if (!r.width || e.closest('.no-scrollbar, [aria-hidden=true], svg')) return false
      return r.right > w + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'ellipsis')
    })
    return bad[0]?.textContent.slice(0, 60) ?? ''
  })()`)
/** The number on Home, whichever layout it is. */
const onHome = () =>
  S.evaluate(`(() => {
    const t = document.getElementById('root').innerText
    const m = ${PHONE} ? t.match(/Left to spend[\\s\\S]{0,40}?₱([\\d,.]+)\\s*left/) : t.match(/Left to spend\\s*₱([\\d,.]+)/)
    return m ? Number(m[1].replace(/,/g, '')) : null
  })()`)
/** Home says `want`, given a moment to catch up, and still does a second later. */
const homeSays = async (name, want) => {
  for (let i = 0; i < 20 && !same(await onHome(), want); i++) await sleep(300)
  await sleep(1000)
  const says = await onHome()
  check(name, same(says, want), String(says))
}
const home = async () => {
  await S.goto(APP + '/', 1500)
  await S.until(`/Left to spend/.test(document.getElementById('root').innerText)`, 40000)
  await sleep(1200)
}
const change = code =>
  S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    const { reconcileBalances } = await import('/src/db/balances.ts')
    const now = new Date().toISOString()
    const add = row => db.transactions.add({ date: now, synced: 0, syncId: crypto.randomUUID(), updatedAt: now, ...row })
    ${code}
    await reconcileBalances()
  })()`)
const same = (a, b) => a != null && Math.abs(a - b) < 0.5

try {
  await S.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PHONE ? 852 : 900,
    deviceScaleFactor: PHONE ? 2 : 1,
    mobile: PHONE,
  })
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 90000)
  /* A small ledger of made-up figures: ₱30,000 to spend from, ₱24,000 of it
     paid today, a ₱2,400 bill before the next payday in two weeks, and a
     ₱7,600 card bill due after it. */
  await S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    const { reconcileBalances } = await import('/src/db/balances.ts')
    const at = (n, h = 9) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d }
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
    const stamp = new Date().toISOString()
    for (const t of ['accounts', 'balances', 'transactions', 'recurring', 'debts', 'goals', 'templates', 'notifications', 'wishes'])
      await db[t]?.clear()
    await db.meta.bulkDelete(['paydayPlan', 'forecastFloor', 'forecastSettings', 'notificationsLookedAt'])
    const account = (name, type, opening, more = {}) => ({ name, type, opening, balance: opening, currency: 'PHP', syncId: crypto.randomUUID(), updatedAt: stamp, ...more })
    await db.accounts.bulkAdd([
      account('Wallet', 'cash', 2000, { sort_order: 0 }),
      account('Payroll', 'bank', 4000, { role: 'spending', sort_order: 1 }),
      account('Rainy day', 'bank', 20000, { role: 'savings', sort_order: 2 }),
      account('Sample Card', 'credit', 0, { creditLimit: 40000, cutoffDate: at(-3).getDate(), dueDate: at(18).getDate(), minimumPayment: 500, sort_order: 3 }),
    ])
    const add = row => db.transactions.add({ synced: 0, syncId: crypto.randomUUID(), updatedAt: stamp, ...row })
    await add({ type: 'expense', amount: 7600, date: at(-10).toISOString(), account: 'Sample Card', category: 'Shopping', description: 'Desk chair' })
    await add({ type: 'inflow', amount: 24000, date: new Date(Date.now() - 60000).toISOString(), account: 'Payroll', category: 'Income', description: 'Salary' })
    await db.recurring.bulkAdd([
      { name: 'Salary', type: 'inflow', amount: 24000, frequency: 'monthly', nextDate: ymd(at(14)), account: 'Payroll', category: 'Income', active: true, syncId: crypto.randomUUID(), updatedAt: stamp },
      { name: 'Power', type: 'expense', amount: 2400, frequency: 'monthly', nextDate: ymd(at(5)), account: 'Payroll', category: 'Bills', active: true, syncId: crypto.randomUUID(), updatedAt: stamp },
    ])
    await reconcileBalances()
    await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
    await db.meta.put({ key: 'yearWrappedSeen', value: new Date().getFullYear() })
    localStorage.setItem('spendr-view-mode', '${PART}'); localStorage.setItem('spendr-theme', '${THEME}'); localStorage.setItem('spendr-style', '${STYLE}')
  })()`)

  // ── Pay that just came in ──
  await S.goto(APP + '/', 500)
  check(
    'pay that came in is offered a plan on the spot',
    await S.until(`/Your pay is in[\\s\\S]*Plan it/.test(document.body.innerText)`, 30000),
  )
  await shot('toast')
  await homeSays('Home starts from everything less the bill and the card', 20000)
  await S.goto(APP + '/notifications', 2500)
  check(
    'and it stays in the bell',
    await S.until(`/Your pay is in[\\s\\S]*Plan the ₱24,000 until/.test(document.body.innerText)`, 20000),
  )
  await shot('bell')
  await home()
  await sleep(1500)
  check('the offer is not made twice', !/Your pay is in/.test(await S.evaluate(`document.body.innerText`)))
  await shot('home')

  // ── The plan ──
  if (PHONE) check('Home has a quiet way in too', await press('Plan it', 'document'))
  else {
    await S.evaluate(`document.querySelector('.d-stat-open').click()`)
    await sleep(700)
    check('its breakdown has a way in', await press('Plan this payday'))
  }
  await S.until(`/Use this plan/.test(${dialog}?.innerText ?? '')`, 8000)
  let t = await dialogText()
  check(
    'the plan is filled in already',
    /₱20,000 to spend until/.test(t) && /Power/.test(t) && /Sample Card/.test(t),
    t,
  )
  check('nothing in it is cut off', !(await cut()), await cut())
  await shot('plan')

  await press('Sample Card')
  t = await dialogText()
  check('the card says what it is and when', /The bill is ₱7,600, due/.test(t), t)
  await press('Half now, half next payday')
  t = await dialogText()
  check(
    'half of it is offered, paid by the due date',
    /Paid in full by the due date/.test(t) && /Set aside ₱3,800/.test(t),
    t,
  )
  check('nothing in the card sheet is cut off', !(await cut()), await cut())
  await shot('card')
  await press('Set aside')
  t = await dialogText()
  check('the plan has half of it', /Half of the ₱7,600 bill/.test(t) && /₱23,800 to spend/.test(t), t)

  await press('Savings')
  await type('Savings for this payday', '5000')
  await press('Set aside')
  await press('Add another line')
  await type('Groceries', 'Family')
  await type('Amount for this line', '2500')
  await shot('line')
  await press('Add it')
  t = await dialogText()
  check('savings and a line of your own come off it', /₱16,300 to spend/.test(t) && /Family/.test(t), t)
  check('and nothing is cut off with them in', !(await cut()), await cut())
  await shot('planned')

  const count = () => S.evaluate(`import('/src/db/db.ts').then(m => m.default.transactions.count())`)
  const before = await count()
  await press('Use this plan')
  check('it says so', await S.until(`/Plan saved/.test(document.body.innerText)`, 5000))
  await sleep(1500)
  await homeSays('Home has the number it decided', 16300)
  check('and nothing was logged', (await count()) === before)
  if (PHONE)
    check('the way in on Home is gone', !/Plan it/.test(await S.evaluate(`document.getElementById('root').innerText`)))

  // ── What it is made of adds up ──
  await S.evaluate(
    PHONE
      ? `[...document.querySelectorAll('#root button')].find(b => /left/.test(b.innerText) && /a day/.test(b.innerText)).click()`
      : `document.querySelector('.d-stat-open').click()`,
  )
  await sleep(1000)
  const lines = await S.evaluate(
    `[...${dialog}.innerText.matchAll(/^([−+]?)₱([\\d,.]+)$/gm)].map(m => (m[1] === '−' ? -1 : 1) * Number(m[2].replace(/,/g, '')))`,
  )
  check(
    'the rows add up to the number',
    lines.length >= 5 &&
      same(
        lines.slice(0, -1).reduce((s, n) => s + n, 0),
        lines.at(-1),
      ) &&
      same(lines.at(-1), 16300),
    JSON.stringify(lines),
  )
  check('and it offers to change the plan', /Change the plan/.test(await dialogText()))
  check('nothing in it is cut off either', !(await cut()), await cut())
  await shot('breakdown')
  await home()

  // ── And then a fortnight of living on it ──
  await change(`await add({ type: 'expense', amount: 300, account: 'Wallet', category: 'Food', description: 'Lunch' })`)
  await homeSays('cash spent comes off it', 16000)
  await change(
    `await add({ type: 'expense', amount: 500, account: 'Sample Card', category: 'Food', description: 'Dinner' })`,
  )
  await homeSays('and so does the card, the same day', 15500)
  await change(
    `await add({ type: 'transfer', amount: 3800, fromAccount: 'Payroll', toAccount: 'Sample Card', category: 'Transfer', description: 'Card payment' })`,
  )
  await homeSays('paying the half that was planned changes nothing', 15500)
  await change(
    `await add({ type: 'transfer', amount: 5000, fromAccount: 'Payroll', toAccount: 'Rainy day', category: 'Transfer', description: 'Savings' })`,
  )
  await homeSays('nor does moving the savings', 15500)
  await change(
    `await add({ type: 'expense', amount: 1000, account: 'Wallet', category: 'Family', description: 'Groceries' })`,
  )
  await homeSays('nor spending on the line set aside for it', 15500)
  await change(`
    await add({ type: 'expense', amount: 2400, account: 'Payroll', category: 'Bills', description: 'Power' })
    const power = (await db.recurring.toArray()).find(r => r.name === 'Power')
    const next = new Date(power.nextDate + 'T00:00:00')
    next.setMonth(next.getMonth() + 1)
    await db.recurring.update(power.id, { nextDate: next.getFullYear() + '-' + String(next.getMonth() + 1).padStart(2, '0') + '-' + String(next.getDate()).padStart(2, '0') })`)
  await homeSays('nor does paying the bill', 15500)
  // The whole card, clear of the bar at the foot of the phone.
  if (PHONE)
    await S.evaluate(
      `[...document.querySelectorAll('h2, h3')].find(e => /^Left to spend/.test(e.textContent))?.scrollIntoView({ block: 'center' })`,
    )
  await sleep(600)
  await shot('later')

  await S.goto(APP + '/insights/forecast', 2500)
  await S.until(`/Left to spend/.test(document.getElementById('root').innerText)`, 30000)
  await sleep(1500)
  check('Forecast says the same', /₱15,500/.test(await S.evaluate(`document.getElementById('root').innerText`)))
  await shot('forecast')

  await S.goto(APP + '/?plan=payday', 2500)
  check('a link opens the plan', await S.until(`/Use this plan/.test(${dialog}?.innerText ?? '')`, 20000))
  await sleep(900)
  t = await dialogText()
  check(
    'with what is still to go in it',
    /Cancel/.test(t) && /₱1,000 of ₱2,500 spent/.test(t) && /All ₱5,000 moved/.test(t),
    t,
  )
  check('and the address is put back', (await S.evaluate(`location.search`)) === '')
  await shot('change')

  const errors = S.consoleLog.filter(l => l.type === 'error' || l.type === 'exception')
  check('nothing logged as an error', errors.length === 0, JSON.stringify(errors.slice(0, 3)))
} catch (e) {
  check('ran to the end', false, e.message)
}
await S.close()
process.exit()
