// Recurring's calendar: logos on their days, ticks where a charge was made, a figure that follows the month, and nothing under it that moves.
// PART=phone|desktop, W=width, THEME=light|dark, STYLE=vivid|flat.
import { session, sleep, APP } from './harness.mjs'

const PART = process.env.PART || 'phone'
const PHONE = PART === 'phone'
const W = Number(process.env.W || (PHONE ? 393 : 1440))
const THEME = process.env.THEME || 'dark'
const STYLE = process.env.STYLE || 'flat'
const S = await session()
const tag = `${PART}-${W}-${THEME}-${STYLE}`
try {
  await S.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PHONE ? 1300 : 1000,
    deviceScaleFactor: PHONE ? 2 : 1,
    mobile: PHONE,
  })
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  /* Today is the 18th, whatever day it is: a bill paid on the 3rd, one late since the 10th, three things on the 25th. */
  const want = JSON.parse(
    await S.evaluate(`(async () => {
      const { default: db } = await import('/src/db/db.ts')
      await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
      localStorage.setItem('spendr-view-mode', '${PART}'); localStorage.setItem('spendr-theme', '${THEME}'); localStorage.setItem('spendr-style', '${STYLE}')
      const now = new Date()
      const at = (m, d) => { const x = new Date(now.getFullYear(), now.getMonth() + m, d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') }
      await db.recurring.clear()
      const mk = (name, type, amount, nextDate, more) => ({ syncId: crypto.randomUUID(), name, type, amount, frequency: 'monthly', account: 'BPI', category: 'Subscriptions', active: true, nextDate, dueDay: Number(nextDate.slice(8)), synced: 0, ...more })
      const rows = [
        mk('Google One', 'expense', 119, at(1, 3)),
        mk('Spotify', 'expense', 169, at(0, 10)),
        mk('AIA life plan', 'expense', 2500, at(0, 25)),
        mk('Speed payroll', 'inflow', 15000, at(0, 25), { category: 'Salary' }),
        mk('Savings', 'transfer', 3000, at(0, 25), { toAccount: 'GCash' }),
        mk('ChatGPT', 'expense', 1100, at(0, 27), { active: false }),
      ]
      const ids = await db.recurring.bulkAdd(rows, { allKeys: true })
      await db.transactions.add({ txId: crypto.randomUUID(), type: 'expense', amount: 119, description: 'Google One', account: 'BPI', payment: 'BPI', category: 'Subscriptions', date: new Date(at(0, 3) + 'T10:00:00').toISOString(), recurringId: ids[0], recurringSyncId: rows[0].syncId, recurringPrevDate: at(0, 3), synced: 0 })
      const word = m => new Date(now.getFullYear(), now.getMonth() + m, 1).toLocaleDateString('en-PH', { month: 'long' })
      return JSON.stringify({ paid: at(0, 3), late: at(0, 10), full: at(0, 25), paused: at(0, 27), today: at(0, 18), now: word(0), next: word(1), last: word(-1) })
    })()`),
  )
  // The page's own clock says the 18th.
  await S.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => { const Real = Date, off = new Real('${want.today}T09:00:00').getTime() - Real.now()
      window.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + off) } static now() { return Real.now() + off } } })()`,
  })
  await S.goto(APP + '/recurring', 1000)
  await S.until(`document.querySelector('[data-day="${want.full}"]')`, 40000)
  await sleep(1200)
  const text = () => S.evaluate(`document.getElementById('root').innerText`)
  const label = d => S.evaluate(`document.querySelector('[data-day="${d}"]')?.getAttribute('aria-label') ?? null`)
  const press = l => S.evaluate(`document.querySelector('[aria-label="${l}"]').click()`)
  /** Where the thing under the calendar starts: the tabs on the phone, the grid's own foot on the computer. */
  const foot = () =>
    S.evaluate(
      `Math.round(document.querySelector('[aria-label="Next month"]').closest('[data-month]').getBoundingClientRect().bottom)`,
    )
  const figure = () =>
    S.evaluate(
      `(() => { const t = document.getElementById('root').innerText; return t.slice(t.search(/Bills (left in|in|paid in) /)).split('\\n').filter(Boolean).slice(0, 2).join(' ') })()`,
    )

  await S.shot(`bill-calendar-${tag}.png`)
  S.check(
    'a charge is a tick on the day it was due',
    /Google One, paid/.test(await label(want.paid)),
    await label(want.paid),
  )
  S.check('one not paid says how late', /Spotify, 8 days overdue/.test(await label(want.late)), await label(want.late))
  const full = await label(want.full)
  S.check(
    'a shared day holds all three, the bill first',
    /AIA[^.]*, due\. Speed payroll, due\. Savings, due/.test(full),
    full,
  )
  S.check('a paused bill is on no day', (await label(want.paused)) === null)
  const f = await figure()
  S.check('the figure is the bills left, not pay or transfers', f === `Bills left in ${want.now} ₱2,669.00`, f)
  const marks = await S.evaluate(
    `[...document.querySelectorAll('[data-day]')].map(b => { const s = b.querySelector('svg'); const r = s?.getBoundingClientRect(); return r ? Math.round(Math.min(r.width, r.height)) : 0 })`,
  )
  S.check('every day with something on it draws a mark', marks.length >= 3 && marks.every(m => m >= 8), marks)

  await S.evaluate(`document.querySelector('[data-day="${want.full}"]').click()`)
  await sleep(500)
  await S.shot(`bill-calendar-${tag}-day.png`)
  const day = await text()
  if (PHONE) {
    const list = day.slice(day.indexOf(`${want.now} 25`), day.indexOf('Spotted in your history') + 1 || undefined)
    S.check(
      'a picked day lists only its own',
      /AIA/.test(list) && /Savings/.test(list) && !/Spotify/.test(list),
      list.slice(0, 200),
    )
  } else
    S.check(
      'a picked day lists what is on it',
      (day.match(/Speed payroll/g) ?? []).length === 1,
      'pay is not in the Bills tab, so it shows once',
    )

  const feet = [await foot()]
  await press('Next month')
  await sleep(1300)
  const next = await figure()
  S.check('next month is all its bills', next === `Bills in ${want.next} ₱2,788.00`, next)
  await S.shot(`bill-calendar-${tag}-next.png`)
  for (let i = 0; i < 8; i++) {
    feet.push(await foot())
    await press('Next month')
    await sleep(120)
  }
  S.check('nothing under it moves from month to month', new Set(feet).size === 1, feet.join(' '))
  await S.clickText('Now')
  await sleep(900)
  S.check('Now comes back to this month', (await figure()).startsWith(`Bills left in ${want.now}`), await figure())
  await press('Previous month')
  await sleep(900)
  S.check('a month gone by is what was paid', (await figure()).startsWith(`Bills paid in ${want.last}`), await figure())
  S.check(
    'nothing off the right edge',
    await S.evaluate(
      `document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-day], [data-day] *')].every(e => e.getBoundingClientRect().right <= innerWidth)`,
    ),
  )
  const errors = S.consoleLog.filter(l => /error|exception/i.test(l.type) && !/Supabase/.test(l.text))
  S.check('no errors in the console', !errors.length, errors[0]?.text.slice(0, 200))
} finally {
  await S.close()
}
