// Net worth and Forecast: the figures on each page agree with each other, everything fits, and pictures of both.
// PART=phone|desktop, W=width, THEME=light|dark, STYLE=vivid|flat.
import { session, sleep, APP } from './harness.mjs'

const PART = process.env.PART || 'phone'
const W = Number(process.env.W || (PART === 'phone' ? 393 : 1440))
const THEME = process.env.THEME || 'dark'
const STYLE = process.env.STYLE || 'vivid'
const S = await session()
const ok = []
const check = (name, pass, detail = '') => {
  ok.push(!!pass)
  console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : detail)
}
const text = () => S.evaluate(`document.getElementById('root').innerText`)
/** Every peso figure in a stretch of text, signed. */
const pesos = t =>
  [...t.matchAll(/([+−-]?)₱([\d,]+\.\d\d)/g)].map(m => (m[1] && m[1] !== '+' ? -1 : 1) * Number(m[2].replace(/,/g, '')))
const near = (a, b) => Math.abs(a - b) < 0.011
const fits = () =>
  S.evaluate(
    `(() => { const w = document.documentElement.clientWidth; const out = [...document.querySelectorAll('#root button *, #root p, #root h2')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1 && !e.closest('svg, .no-scrollbar') }); return out.length ? out[0].textContent.slice(0, 60) : '' })()`,
  )
const open = async (path, ready) => {
  await S.goto(APP + path, 1200)
  const there = await S.until(`${ready}.test(document.getElementById('root').innerText)`, 30000)
  await sleep(1200)
  return there
}
const shotAt = async (heading, name) => {
  await S.evaluate(
    `(() => { const h = [...document.querySelectorAll('h2, h3')].find(h => h.textContent.trim().startsWith(${JSON.stringify(heading)})); h?.scrollIntoView({ block: 'start' }); const m = document.getElementById('app-main'); (m && m.scrollTop ? m : window).scrollBy(0, -110) })()`,
  )
  await sleep(700)
  await S.shot(name)
}
const tag = `${PART}-${W}-${THEME}${STYLE === 'flat' ? '-flat' : ''}`

try {
  await S.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PART === 'phone' ? 852 : 900,
    deviceScaleFactor: PART === 'phone' ? 2 : 1,
    mobile: PART === 'phone',
  })
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  // A plan bought last month with months still ahead: what once made the page disagree with itself. And a floor.
  await S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    const card = (await db.accounts.toArray()).find(a => a.type === 'credit')
    const d = new Date()
    await db.transactions.bulkAdd([0, 1, 2, 3].map(i => ({ txId: crypto.randomUUID(), type: 'expense', amount: 1500, account: card.name, category: 'Shopping', description: 'Desk (' + (i + 1) + '/4)', installmentId: 'qa-desk', date: new Date(d.getFullYear(), d.getMonth() - 1 + i, 6, 12).toISOString() })))
    await db.meta.put({ key: 'forecastFloor', value: 20000 })
    await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
    localStorage.setItem('spendr-view-mode', '${PART}'); localStorage.setItem('spendr-theme', '${THEME}'); localStorage.setItem('spendr-style', '${STYLE}')
  })()`)

  if (PART === 'phone') {
    await open('/insights/net-worth', '/Month by month/')
    let t = await text()
    const top = pesos(t.slice(t.indexOf('Today')))[0]
    const months = pesos(t.slice(t.indexOf('Month by month')))
    check('this month is the figure at the top', near(top, months[0]), `${top} vs ${months[0]}`)
    check('and moved by what is between it and last month', near(months[0] - months[2], months[1]), months.slice(0, 3))
    const made = t.slice(t.indexOf('made of'), t.indexOf('Month by month'))
    check('each side is headed once', made.split('You have').length === 2 && made.split('You owe\n').length === 2, made)
    check('nothing runs off the side', !(await fits()), await fits())
    await S.shot(`networth-top-${tag}.png`)
    await shotAt('What it', `networth-made-${tag}.png`)
    await shotAt('Month by month', `networth-months-${tag}.png`)

    await open('/insights/forecast', '/Coming up/')
    t = await text()
    const figure = t.match(/Left to spend\s+₱([\d,.]+)/)?.[1]
    check('leads with what is left to spend', !!figure && /₱[\d,.]+ a day until/.test(t), t.slice(0, 200))
    // The second line of a row is about it, not in the sum: "₱24,000 came in Dec 15".
    const sum = pesos(
      t
        .slice(t.indexOf('In your spending accounts'), t.indexOf('What the line counts'))
        .replace(/₱[\d,.]+ (?=[a-z])/g, '')
        .replace(/(₱[\d,]+)(?![\d,.])/g, '$1.00'),
    )
    const left = sum.pop()
    check('the sum adds up', near(Math.abs(sum.reduce((a, b) => a + b, 0)), left), `${sum} = ${left}`)
    check('nothing runs off the side', !(await fits()), await fits())
    await S.shot(`forecast-top-${tag}.png`)
    await shotAt('What it adds up from', `forecast-sum-${tag}.png`)
    await shotAt('Coming up', `forecast-ahead-${tag}.png`)

    await open('/', '/Next 30 days/')
    check('Home says the same', (await text()).includes(`₱${figure?.replace(/\.00$/, '')} left`), figure)
    await shotAt('Next 30 days', `forecast-home-${tag}.png`)
    await open('/insights', '/Forecast/')
    check('and so does Insights', /Left to spend\s+₱[\d,.]+K?/.test(await text()))
    await S.evaluate(
      `document.querySelector('a[href="/insights/forecast"], [aria-label^="Forecast"]')?.scrollIntoView({ block: 'center' })`,
    )
    await sleep(600)
    await S.shot(`forecast-tile-${tag}.png`)
  } else {
    await open('/', '/Left to spend/')
    const home = (await text()).match(/Left to spend\s+₱([\d,.]+)/)?.[1]
    check('Home gives it, and by the day', !!home && /₱[\d,.]+ a day until/.test(await text()))
    await S.shot(`forecast-home-${tag}.png`)
    await open('/insights?tab=forecast', '/Insights/')
    // Pressed until it answers: the tabs are drawn a moment before they can be pressed.
    await S.until(
      `(() => { if (/Tightest day/.test(document.getElementById('root').innerText)) return true; [...document.querySelectorAll('button, a')].find(b => b.textContent.trim() === 'Forecast' && !b.closest('nav'))?.click(); return false })()`,
      20000,
    )
    await sleep(1000)
    const t = await text()
    check('Insights gives the same figure', t.match(/Left to spend\s+₱([\d,.]+)/)?.[1] === home, t)
    await S.shot(`forecast-${tag}.png`)
  }
} catch (e) {
  check('ran to the end', false, e.message)
}
console.log(`${ok.filter(Boolean).length}/${ok.length} passed`)
await S.close()
process.exit(ok.every(Boolean) ? 0 : 1)
