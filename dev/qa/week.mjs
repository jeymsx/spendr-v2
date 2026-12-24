// The weekly summary: on the bell once, on Monday morning, a day later when pay comes in; what it says;
// "Try it" followed up the Monday after; and the switch that turns it off.
//   PART=phone,days,switch,looks,web THEME=light|dark|black node dev/qa/week.mjs
//   THEME=black is Lights out
import { APP, session, sleep } from './harness.mjs'

const THEME = process.env.THEME ?? 'dark'
const PARTS = (process.env.PART ?? 'phone,days,switch,looks,web').split(',')

const s = await session()
const db = work => s.evaluate(`(async () => { const { default: db } = await import('/src/db/db.ts'); ${work} })()`)

/** The page's clock: this December, whatever day it is really. */
let clock = null
const setNow = async (day, hour) => {
  if (clock) await s.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clock })
  const r = await s.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => { const R = Date, off = new R(2026, 11, ${day}, ${Math.floor(hour)}, ${(hour % 1) * 60}).getTime() - R.now();
      class D extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off) } static now() { return R.now() + off } }
      window.Date = D })()`,
  })
  clock = r.identifier ?? r.result?.identifier
}

// ── The ledgers. Eight ordinary weeks, then Dec 14 to 20. [day of the week, category, amount, more] ──
const LONG = 'Weekend dining out with the barkada'
const USUAL = [
  [0, 'Food', 800],
  [1, 'Transpo', 180],
  [2, 'Food', 800],
  [3, 'Shopping', 600],
  [4, 'Food', 800],
  [4, 'Transpo', 180],
  [5, 'Shopping', 600],
  [6, 'Food', 800],
]
const DEAR = [
  [0, 'Food', 800],
  [1, 'Transpo', 180],
  [2, 'Food', 700],
  [3, 'Shopping', 1900],
  [4, 'Food', 700],
  [4, 'Transpo', 180],
  [5, 'Shopping', 1200],
  [6, 'Shopping', 900],
]
const RENT = [0, 'Rent', 6000, { recurringId: 77 }]
const HOTEL = [5, 'Food', 7500, { tags: ['baguio'], outsideLimits: true }]
const LEDGERS = {
  dear: { usual: USUAL, week: [...DEAR, RENT, HOTEL] },
  ordinary: { usual: USUAL, week: USUAL },
  cheap: { usual: USUAL, week: [USUAL[0], USUAL[1], USUAL[3], USUAL[5], USUAL[6]] },
  long: {
    usual: USUAL.map(([d, c, a]) => [d, c === 'Shopping' ? LONG : c, a * 1000]),
    week: [...DEAR.map(([d, c, a]) => [d, c === 'Shopping' ? LONG : c, a * 1000 + 0.75]), RENT, HOTEL],
  },
  empty: { usual: [], week: [] },
}
/** @param pay  days in December on which a weekly salary came in */
const fill = (name, pay = [], next = [], keep = false) =>
  db(`
    const { usual, week } = ${JSON.stringify(LEDGERS[name])}
    const rows = []
    const put = (day, category, amount, more = {}) => {
      const date = new Date(2026, 11, day, 12).toISOString()
      rows.push({ type: 'expense', description: category + ' ' + day, category, amount, account: 'GCash', date, synced: 1, updatedAt: date, txId: crypto.randomUUID(), ...more })
    }
    for (let i = 1; i <= 8; i++) usual.forEach(([d, c, a]) => put(14 - 7 * i + d, c, a))
    if (usual.length) put(14 - 7 * 11, 'Food', 100)
    week.forEach(([d, c, a, more]) => put(14 + d, c, a, more))
    ;${JSON.stringify(next)}.forEach(([d, c, a]) => put(21 + d, c, a))
    ;${JSON.stringify(pay)}.forEach(d => put(d, 'Salary', 9000, { type: 'inflow', description: 'Salary', recurringId: 88 }))
    await db.transactions.clear()
    await db.recurring.clear()
    await db.trips.clear()
    if (${pay.length}) await db.recurring.put({ id: 88, name: 'Salary', type: 'inflow', amount: 9000, account: 'GCash', category: 'Salary', frequency: 'weekly', nextDate: '2026-12-' + (Math.max(...${JSON.stringify(pay)}, 0) + 7), active: true, synced: 1 })
    if (week.some(w => w[3]?.tags)) await db.trips.put({ tag: 'baguio', start: '2026-12-19', end: '2026-12-20', outside: true, synced: 1 })
    if (week.some(w => w[1] === ${JSON.stringify(LONG)}) && !(await db.categories.where('name').equals(${JSON.stringify(LONG)}).first()))
      await db.categories.put({ name: ${JSON.stringify(LONG)}, icon: '🍷', color: '#FF6B6B', type: 'expense', budget: 0, synced: 1 })
    await db.transactions.bulkAdd(rows)
    ${keep ? '' : `await db.notifications.clear(); await db.meta.bulkDelete(['weekTries', 'weekSummary', 'paySaidOn', 'paydayPlan'])`}
    await db.meta.put({ key: 'notificationsLookedAt', value: new Date(2026, 11, 20, 20).toISOString() })`)

const weeks = () => db(`return (await db.notifications.toArray()).filter(n => n.kind === 'week')`)
const pays = () => db(`return (await db.notifications.toArray()).filter(n => n.kind === 'payday').length`)
/** Open Home at a time and let the bell catch up. */
const at = async (day, hour) => {
  await setNow(day, hour)
  await s.goto(APP + '/', 800)
  await s.until(`!!document.querySelector('#root')?.innerText.trim()`, 20000)
  await sleep(2600)
}
const DIALOG = `[...document.querySelectorAll('[role=dialog]')].at(-1)`
const dialog = () => s.evaluate(`${DIALOG}?.innerText ?? ''`)
const press = async name => {
  const hit = await s.evaluate(
    `(() => { const b = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === ${JSON.stringify(name)} && !b.disabled).at(-1); b?.click(); return !!b })()`,
  )
  await sleep(700)
  return hit
}
const openWeek = async (week = '2026-12-14') => {
  await s.goto(APP + '/?week=' + week, 600)
  const up = await s.until(`/Your week, /.test(${DIALOG}?.innerText ?? '')`, 20000)
  await sleep(900)
  return up
}
/** Lines cut short, a figure broken over two lines, or a last line of one short word. */
const cut = () =>
  s.evaluate(`(() => {
    const d = ${DIALOG}; if (!d) return 'no dialog'
    const out = []
    for (const e of d.querySelectorAll('p, h3, button')) {
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') out.push('cut: ' + e.textContent)
    }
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

async function looks(on) {
  for (const name of ['ordinary', 'cheap', 'long']) {
    await fill(name)
    await setNow(21, 10)
    s.check(`${on}, ${name}: it opens`, await openWeek())
    await s.shot(`week-${on}-${name}-${THEME}.png`)
    s.check(`${on}, ${name}: nothing is cut off`, !(await cut()), await cut())
    const words = await dialog()
    if (name === 'ordinary')
      s.check(
        `${on}: an ordinary week says so, and stops`,
        /An ordinary week/.test(words) && !/Try this week/.test(words),
        words,
      )
    if (name === 'cheap')
      s.check(
        `${on}: a cheaper week is not told to do better`,
        /less than your usual/.test(words) && !/Try this week/.test(words),
        words,
      )
  }
}

if (PARTS.includes('phone')) {
  await start(393, 851, 'phone')

  await fill('dear')
  await at(21, 8.5)
  s.check('before nine on Monday, nothing', (await weeks()).length === 0)
  await at(21, 10)
  const [one, ...rest] = await weeks()
  s.check('after nine, one message', !!one && !rest.length && !one.read, JSON.stringify(one))
  s.check(
    'with the week and the figure',
    /Dec 14 to 20/.test(one?.title) && /₱6,560 spent, ₱[\d,]+ more/.test(one?.body),
    `${one?.title} / ${one?.body}`,
  )
  await s.goto(APP + '/notifications', 1500)
  await s.shot(`week-phone-bell-${THEME}.png`)
  await s.evaluate(`[...document.querySelectorAll('button')].find(b => /Your week/.test(b.textContent))?.click()`)
  s.check(
    'the bell opens it over Home',
    await s.until(
      `/Your week, /.test(${DIALOG}?.innerText ?? '') && location.pathname === '/' && !location.search`,
      15000,
    ),
  )
  await sleep(900)
  await s.shot(`week-phone-dear-${THEME}.png`)
  const words = await dialog()
  s.check(
    'Shopping made the difference, and Food went the other way',
    /Shopping came to/.test(words) && /Food came to/.test(words),
    words,
  )
  s.check(
    'rent and the trip are beside it, not in it',
    /Not counting ₱6,000 of bills and ₱7,500 on #baguio/.test(words),
    words,
  )
  s.check('nothing is cut off', !(await cut()), await cut())
  s.check('there is one thing to try', /Try this week/.test(words) && /Keep Shopping within ₱1,200/.test(words), words)
  await press('Try it')
  await s.shot(`week-phone-toast-${THEME}.png`)
  s.check('and it is kept', (await db(`return (await db.meta.get('weekTries'))?.value?.[0]?.answer`)) === 'yes')
  await openWeek()
  s.check(
    'opened again, it says how it is going',
    /Trying this week/.test(await dialog()) && /₱0 so far/.test(await dialog()),
    await dialog(),
  )
  await s.shot(`week-phone-trying-${THEME}.png`)

  // The Monday after, both ways.
  for (const [how, next] of [
    ['kept', [[2, 'Shopping', 700]]],
    [
      'not',
      [
        [1, 'Shopping', 1500],
        [4, 'Shopping', 500],
      ],
    ],
  ]) {
    await fill('dear', [], [...USUAL.filter(r => r[1] !== 'Shopping'), ...next], true)
    await at(28, 10)
    await openWeek('2026-12-21')
    const then = await dialog()
    s.check(
      `next Monday it says how it went: ${how}`,
      how === 'kept'
        ? /Shopping stayed within ₱1,200/.test(then)
        : /Shopping came to ₱2,000/.test(then) && /You were trying for ₱1,200/.test(then),
      then,
    )
    s.check(`and leaves it at that: ${how}`, !/Try this week/.test(then), then)
    await s.shot(`week-phone-went-${how}-${THEME}.png`)
  }
}

if (PARTS.includes('days')) {
  await start(393, 851, 'phone')

  // Not this week.
  await fill('dear')
  await setNow(21, 10)
  await openWeek()
  await press('Not this week')
  await openWeek()
  s.check('"Not this week" takes the idea away', !/Try this week/.test(await dialog()), await dialog())
  await press('Done')

  // Pay on the same day goes first.
  await fill('dear', [7, 14, 21])
  await at(21, 10)
  s.check(
    'pay came in: the week waits',
    (await pays()) >= 1 && (await weeks()).length === 0,
    `${await pays()} pay, ${(await weeks()).length} week`,
  )
  await at(22, 10)
  s.check('and comes on Tuesday, still news', (await weeks()).length === 1 && !(await weeks())[0].read)
  // Somebody who only opens it on a Thursday, which is payday.
  await fill('dear', [10, 17, 24])
  await at(24, 10)
  s.check('first opened on a payday: pay only', (await pays()) >= 1 && (await weeks()).length === 0)
  await at(25, 10)
  s.check('and the week the day after', (await weeks()).length === 1)
  await fill('dear')
  await at(21, 10)
  s.check('said at nine', (await weeks()).length === 1)
  await fill('dear', [7, 14, 21], [], true)
  await at(21, 13)
  s.check('pay at noon takes back one nobody has read', (await weeks()).length === 0 && (await pays()) >= 1)
  await at(22, 10)
  s.check('to say it again on Tuesday, once', (await weeks()).length === 1)
}

if (PARTS.includes('switch')) {
  await start(393, 851, 'phone')
  await fill('dear')
  await setNow(20, 10)
  await s.goto(APP + '/settings', 1500)
  await s.until(`[...document.querySelectorAll('button')].some(b => /^Reminders/.test(b.textContent))`, 40000)
  await s.evaluate(`[...document.querySelectorAll('button')].find(b => /^Reminders/.test(b.textContent))?.click()`)
  await s.until(`document.querySelector('[role=switch][aria-label="Weekly summary"]')`, 8000)
  await sleep(700)
  await s.shot(`week-phone-switch-${THEME}.png`)
  await s.evaluate(`document.querySelector('[role=switch][aria-label="Weekly summary"]').click()`)
  await sleep(500)
  s.check(
    'the switch turns it off',
    (await s.evaluate(
      `document.querySelector('[role=switch][aria-label="Weekly summary"]').getAttribute('aria-checked')`,
    )) === 'false',
  )
  // The week before was on the bell already, and stays: only new ones stop.
  await db('await db.notifications.clear()')
  await at(21, 10)
  s.check('and the bell stays quiet', (await weeks()).length === 0)
}

if (PARTS.includes('looks')) {
  await start(393, 851, 'phone')
  await fill('empty')
  await at(21, 10)
  s.check('an empty ledger is left alone', (await weeks()).length === 0)
  await looks('phone')
}

if (PARTS.includes('web')) {
  await start(1440, 900, 'desktop')
  await fill('dear')
  await at(21, 10)
  s.check('web: one message', (await weeks()).length === 1)
  await s.evaluate(`document.querySelector('button[aria-label^="Notifications"]')?.click()`)
  await sleep(900)
  await s.shot(`week-web-bell-${THEME}.png`)
  await s.evaluate(`[...document.querySelectorAll('button')].find(b => /Your week/.test(b.textContent))?.click()`)
  s.check('web: the bell opens it', await s.until(`/Your week, /.test(${DIALOG}?.innerText ?? '')`, 15000))
  await sleep(900)
  await s.shot(`week-web-dear-${THEME}.png`)
  s.check('web: nothing is cut off', !(await cut()), await cut())
  await press('Try it')
  s.check(
    'web: what to try is kept',
    (await db(`return (await db.meta.get('weekTries'))?.value?.[0]?.answer`)) === 'yes',
  )
  await looks('web')
}
await s.close()
process.exit()
