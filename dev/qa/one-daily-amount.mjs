// The daily amount is the same on Home, Insights and Forecast and never above Budget's; an overdue card says so; a paid bill is not a warning; milestones, badges and picked challenges.
// PART=phone|desktop, W=width, THEME=light|dark, STYLE=vivid|flat.
import { session, sleep, APP } from './harness.mjs'

const PART = process.env.PART || 'phone'
const W = Number(process.env.W || (PART === 'phone' ? 393 : 1440))
const THEME = process.env.THEME || 'dark'
const STYLE = process.env.STYLE || 'vivid'
const PHONE = PART === 'phone'
const S = await session()
const ok = []
const check = (name, pass, detail = '') => {
  ok.push(!!pass)
  console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : detail)
}
const text = () => S.evaluate(`document.getElementById('root').innerText`)
const wide = () =>
  S.evaluate(
    `(() => { const w = document.documentElement.clientWidth; const out = [...document.querySelectorAll('#root button *, #root p, #root h2')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1 && !e.closest('svg, .no-scrollbar') }); return out.length ? out[0].textContent.slice(0, 60) : '' })()`,
  )
const tag = `${PART}-${W}-${THEME}${STYLE === 'flat' ? '-flat' : ''}`
const open = async (path, ready, name) => {
  await S.goto(APP + path, 1200)
  await S.until(`${ready}.test(document.getElementById('root').innerText)`, 30000)
  await sleep(1300)
  const over = await wide()
  check(`${name} fits ${W}px`, !over, over)
  await S.shot(`daily-${name}-${tag}.png`)
  return text()
}
/** The figure under a "Safe to spend" label. */
const safeOf = t => t.match(/Safe to spend\s*₱([\d,.K]+)/)?.[1]
const click = label =>
  S.evaluate(
    `(() => { const b = [...document.querySelectorAll('#root button, [role=dialog] button')].find(b => b.innerText.trim().startsWith(${JSON.stringify(label)})); b?.click(); return !!b })()`,
  )

try {
  await S.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PHONE ? 852 : 900,
    deviceScaleFactor: PHONE ? 2 : 1,
    mobile: PHONE,
  })
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  await S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
    await db.meta.put({ key: 'yearWrappedSeen', value: new Date().getFullYear() })
    localStorage.setItem('spendr-view-mode', '${PART}'); localStorage.setItem('spendr-theme', '${THEME}'); localStorage.setItem('spendr-style', '${STYLE}')
  })()`)

  const home = await open('/', '/Safe to spend/', 'home')
  const forecast = await open('/insights/forecast', '/Safe to spend/', 'forecast')
  const budget = await open('/budget', '/By category/', 'budget')
  const day = budget.match(/₱([\d,.]+)\s*(?:A day|a day to stay within)/)?.[1]
  check(
    'Home and Forecast say the same amount',
    safeOf(home) && safeOf(home) === safeOf(forecast),
    `${safeOf(home)} / ${safeOf(forecast)}`,
  )
  check(
    'and it is the budget’s, or Budget says the money is tighter',
    safeOf(home) === day || /Your money allows/.test(budget),
    `${safeOf(home)} / ${day}`,
  )
  if (!PHONE) {
    const cut = await S.evaluate(
      `[...document.querySelectorAll('#root td')].filter(e => /₱/.test(e.textContent) && [e, ...e.querySelectorAll('*')].some(x => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).textOverflow === 'ellipsis')).map(e => e.textContent)[0] ?? ''`,
    )
    check('no amount in the table is cut', !cut, cut)
    check('the limit is in the table', /Spent\s+Limit\s+Left/.test(budget))
  }
  check('each category is listed once', !/Where the budget goes/.test(budget))
  check('rent is paid in full, not a warning', /Paid in full/.test(budget))

  const accounts = await open('/accounts', '/BPI Credit/', 'accounts')
  check(
    'no due date that has already passed',
    /\d+ days? overdue/.test(accounts) || !/Overdue/.test(home),
    accounts.slice(0, 200),
  )

  const milestones = await open('/achievements?tab=milestones', '/Closest/', 'milestones')
  check('the nearest levels lead', milestones.indexOf('Closest') < milestones.indexOf('Further off'))
  check('one opens its levels', (await click('Money held')) || (await click('Transactions logged')))
  await S.until(`/levels reached/.test(document.querySelector('[role=dialog]')?.innerText ?? '')`, 6000)
  await sleep(700)
  check('and lists them', /to go/.test(await S.evaluate(`document.querySelector('[role=dialog]')?.innerText ?? ''`)))
  await S.shot(`daily-levels-${tag}.png`)

  const badges = await open('/achievements?tab=badges', '/Still to earn/', 'badges')
  check('a locked badge says how', /Log a refund on a purchase/.test(badges))
  const challenges = await open('/achievements?tab=challenges', '/Take one on/', 'challenges')
  check(
    'something is picked, with why',
    /Picked for you/.test(challenges) && /this month|the week before|last 7 days/.test(challenges),
  )
} catch (e) {
  check('ran to the end', false, e.message)
}
console.log(`\n${ok.filter(Boolean).length}/${ok.length} passed (${tag})`)
await S.close()
process.exit(ok.every(Boolean) ? 0 : 1)
