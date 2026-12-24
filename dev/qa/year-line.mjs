// The one line on the yearly Wrapped that no other slide says: which of them a year gets, that it reads whole on a
// phone and a computer, where it stands in the story, what its share button sends, and that a year with little in it
// has no such slide. The clock is moved to January 2, 2027 inside the page.
//   PART=phone,web node dev/qa/year-line.mjs
import { APP, session, sleep } from './harness.mjs'

const PARTS = (process.env.PART ?? 'phone,web').split(',')
const s = await session()
const db = work => s.evaluate(`(async () => { const { default: db } = await import('/src/db/db.ts'); ${work} })()`)
await s.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => { const R = Date, off = new R(2027, 0, 2, 10).getTime() - R.now();
    class D extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off) } static now() { return R.now() + off } }
    window.Date = D })()`,
})

const LONG = 'The Neighborhood Bakery and Coffee Roasters, Katipunan Avenue branch'
/** Each a year of [month, day, type, category, amount, more]. */
const every = work => Array.from({ length: 12 }, (_, i) => work(i + 1)).flat()
const food = m => [m, 3, 'expense', 'Food', m % 2 ? 6000 : 9000]
const YEARS = {
  kept: {
    rows: every(m => [
      [m, 1, 'inflow', 'Salary', 20000],
      [m, 3, 'expense', 'Food', m <= 3 ? 16800 : m >= 10 ? 15000 : 16000],
    ]),
    says: /By December, you kept ₱1,800 more a month\./,
    under: /₱3,200 a month from January to March, ₱5,000 from October to December/,
  },
  arrived: {
    rows: [
      ...every(m => [food(m)]),
      ...[5, 6, 7, 8, 9].flatMap(m => [2, 9, 16, 23].map(d => [m, d, 'expense', 'Food', 240, { description: LONG }])),
      ...every(m => [4, 11].map(d => [m, d, 'expense', 'Transpo', 60, { description: 'Jeep' }])),
    ],
    says: /You first logged .* in May, then 19 more times\./,
    under: /The first on May 2, the latest on September 23/,
  },
  trip: {
    rows: [
      ...every(m => [food(m)]),
      ...[19, 20, 21].map(d => [12, d, 'expense', 'Food', 4500, { tags: ['baguio'], outsideLimits: true }]),
    ],
    says: /₱13,500 of your year went to #baguio\./,
    under: /3 entries, December 19 to 21/,
  },
  little: {
    rows: [
      [11, 9, 'expense', 'Food', 300],
      [12, 4, 'expense', 'Transpo', 60],
    ],
    says: null,
  },
}
const fill = name =>
  db(`
    const rows = ${JSON.stringify(YEARS[name].rows)}.map(([m, d, type, category, amount, more]) => {
      const date = new Date(2026, m - 1, d, 12).toISOString()
      return { type, category, amount, description: category, account: 'GCash', date, synced: 1, updatedAt: date, txId: crypto.randomUUID(), ...more }
    })
    await db.recurring.clear()
    await db.transactions.clear()
    await db.transactions.bulkAdd(rows)`)

const key = k =>
  s.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true }))`)
const slideName = () =>
  s.evaluate(`document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? ''`)
const open = async () => {
  await s.goto(APP + '/wrapped/2026', 1500)
  // It plays by itself, so a slow page can be past the first slide by the time it is seen.
  const up = await s.until(
    `/Slide \\d+ of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`,
    30000,
  )
  await key(' ')
  await sleep(300)
  return up
}
/** The slides' names, stopping on the one asked for. */
const walk = async stop => {
  const names = []
  const total = Number((await slideName()).match(/of (\d+)/)?.[1] ?? 0)
  const from = Number((await slideName()).match(/Slide (\d+)/)?.[1] ?? 1)
  for (let i = from; i <= total; i++) {
    names.push((await slideName()).replace(/^Slide \d+ of \d+: /, '').replace(/, paused$/, ''))
    if (stop?.test(names.at(-1))) break
    if (i < total) await key('ArrowRight')
    await sleep(160)
  }
  return names
}
const LINE = /One thing about your year/

for (const part of PARTS) {
  const phone = part === 'phone'
  await s.send('Emulation.setDeviceMetricsOverride', {
    width: phone ? 393 : 1440,
    height: phone ? 852 : 900,
    deviceScaleFactor: 1,
    mobile: phone,
  })
  await s.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await s.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 90000)
  await s.evaluate(
    `localStorage.setItem('spendr-view-mode', '${phone ? 'phone' : 'desktop'}'); localStorage.setItem('spendr-theme', 'dark'); localStorage.setItem('spendr-year-wrapped-hint', '1')`,
  )

  for (const [name, { says, under }] of Object.entries(YEARS)) {
    await fill(name)
    s.check(`${part}, ${name}: the story opens`, await open())
    if (!says) {
      const names = await walk()
      s.check(
        `${part}, ${name}: no line, and no gap where it would be`,
        !names.some(x => LINE.test(x)) && names.at(-1) === 'Cards to share',
        names.join(' | '),
      )
      continue
    }
    const names = await walk(LINE)
    s.check(
      `${part}, ${name}: it comes after the personality`,
      LINE.test(names.at(-1)) && /personality/.test(names.at(-2) ?? ''),
      names.slice(-3).join(' | '),
    )
    await sleep(2200)
    const seen = await s.evaluate(`(() => {
      const slide = document.querySelector('[data-current-slide]')
      const ps = [...slide.querySelectorAll('p')]
      const box = slide.getBoundingClientRect()
      const tight = ps.filter(p => { const r = p.getBoundingClientRect(); return r.left < box.left + 8 || r.right > box.right - 8 || r.top < box.top + 60 || r.bottom > box.bottom - 40 })
      const cut = [...slide.querySelectorAll('p, span')].filter(e => e.scrollHeight > e.clientHeight + 6 && getComputedStyle(e).overflow === 'hidden')
      return { text: ps.map(p => p.innerText).join(' / '), tight: tight.length, cut: cut.length }
    })()`)
    await s.shot(`year-line-${part}-${name}.png`)
    s.check(`${part}, ${name}: says what the ledger holds`, says.test(seen.text) && under.test(seen.text), seen.text)
    s.check(`${part}, ${name}: whole, and clear of the edges`, !seen.tight && !seen.cut, JSON.stringify(seen))
    if (name !== 'kept') continue
    // Its share button sends the year's own card, as every slide without one of its own does.
    s.check(
      `${part}: sharing from it sends the year`,
      await s.until(
        `(() => { const b = [...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Share your 2026' || b.textContent.trim() === 'Share your 2026'); if (!b || b.disabled) return false; b.click(); return true })()`,
        6000,
      ),
    )
    await sleep(2500)
    s.check(
      `${part}: and the picture is drawn`,
      await s.until(
        `[...document.querySelectorAll('[role=dialog] img, [role=dialog] canvas')].some(e => (e.naturalWidth || e.width) > 200)`,
        15000,
      ),
    )
    await s.shot(`year-line-${part}-share.png`)
  }
}
await s.close()
process.exit()
