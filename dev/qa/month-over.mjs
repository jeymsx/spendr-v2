// "Why November went ₱4,300 over", at the top of Top expenses: a month past its usual, or its limits, names the categories that did it with one reason each, the figures add up to the title, and an ordinary month or a longer range says nothing.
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

/** The heading's block: the card under it on the phone, the panel round it on the computer. */
const why = `[...document.querySelectorAll('#root *')].filter(e => e.childElementCount === 0 && /^Why .* over /.test(e.textContent.trim())).map(e => e.closest('${PHONE ? 'div' : 'section, .d-panel'}'))[0]`
const whyText = () => S.evaluate(`${why}?.innerText ?? ''`)
const money = s => Number(s.replace(/,/g, ''))
/** The title's figure, the rows', and what the line under them adds or takes off. */
const figures = t => {
  const rest = t.match(/(?:was|had|went) ₱([\d,]+) (less|more|left|over)/g)?.at(-1)
  const r = rest?.match(/₱([\d,]+) (less|more|left|over)/)
  return {
    title: money(t.match(/Why .*? ₱([\d,]+) over/)?.[1] ?? '0'),
    rows: [...t.matchAll(/^\+₱([\d,]+)$/gm)].map(m => money(m[1])),
    rest: r && !/^Why/.test(rest) ? money(r[1]) * (/less|left/.test(r[2]) ? -1 : 1) : 0,
  }
}
const open = async (month, range = '1m') => {
  await S.evaluate(
    `import('/src/features/insights/lib/period.ts').then(m => m.setInsights({ range: '${range}', month: ${JSON.stringify(month)} }))`,
  )
  await sleep(300)
  await S.goto(APP + (PHONE ? '/insights/expenses' : '/insights/spending'), 1500)
  await S.until(`/expenses|Every expense/.test(document.getElementById('root').innerText)`, 40000)
  await sleep(1300)
}
const cut = () =>
  S.evaluate(`(() => {
    const w = document.documentElement.clientWidth
    const bad = [...(${why}?.querySelectorAll('p, span, h2') ?? [])].filter(e => {
      const r = e.getBoundingClientRect()
      return r.width && (r.right > w + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'ellipsis'))
    })
    return bad[0]?.textContent.slice(0, 60) ?? ''
  })()`)

try {
  await S.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PHONE ? 852 : 900,
    deviceScaleFactor: PHONE ? 2 : 1,
    mobile: PHONE,
  })
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 90000)
  /* Six months of made-up spending, the same every month but last month: a big
     day of shopping, more food, more fares, and a little less on the rest. */
  const last = await S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    const { reconcileBalances } = await import('/src/db/balances.ts')
    const stamp = new Date().toISOString()
    for (const t of ['transactions', 'recurring', 'debts', 'goals', 'templates', 'notifications', 'wishes']) await db[t]?.clear()
    for (const c of await db.categories.toArray()) await db.categories.update(c.id, { budget: 0, pastLimits: [], rollover: false })
    const today = new Date()
    const rows = []
    const add = (back, day, category, amount, description, type = 'expense') => {
      const d = new Date(today.getFullYear(), today.getMonth() - back, day, 11)
      if (d < today) rows.push({ type, amount, category, description, account: 'GCash', date: d.toISOString(), synced: 0, syncId: crypto.randomUUID(), updatedAt: stamp })
    }
    for (let back = 0; back <= 5; back++) {
      const over = back === 1
      add(back, 5, 'Rent', 12000, 'Rent')
      add(back, 15, 'Income', 24000, 'Salary', 'inflow')
      add(back, 28, 'Income', 24000, 'Salary', 'inflow')
      for (const [day, amount] of over ? [[4, 500], [16, 3200], [22, 700]] : [[4, 500], [12, 500], [22, 500]]) add(back, day, 'Shopping', amount, 'Online shop')
      for (let i = 0; i < (over ? 18 : 12); i++) add(back, 1 + i, 'Food', 180, 'Lunch')
      for (let i = 0; i < (over ? 13 : 8); i++) add(back, 2 + i * 2, 'Transpo', 60, 'Fare')
      add(back, 9, 'Personal', over ? 400 : 600, 'Haircut')
    }
    await db.transactions.bulkAdd(rows)
    await reconcileBalances()
    await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
    await db.meta.put({ key: 'yearWrappedSeen', value: today.getFullYear() })
    localStorage.setItem('spendr-view-mode', '${PART}'); localStorage.setItem('spendr-theme', '${THEME}'); localStorage.setItem('spendr-style', '${STYLE}')
    const d = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
  })()`)

  await open(last)
  let t = await whyText()
  let f = figures(t)
  check('a month past its usual says why', /^Why \w+( \d{4})? went ₱4,080 over usual/m.test(t), t)
  check('three categories, the biggest first', f.rows.join() === '2900,1080,300', JSON.stringify(f))
  check(
    'they and the line under them add up to the title',
    f.rows.reduce((s, n) => s + n, 0) + f.rest === f.title,
    JSON.stringify(f),
  )
  check('one big day', /₱3,200 of it on \w+ 16/.test(t))
  check('more of the same', /6 more purchases than usual/.test(t) && /5 more purchases than usual/.test(t))
  check('nothing in it is cut off', !(await cut()), await cut())
  await S.shot(`why-usual-${tag}.png`)

  await open(null)
  check('an ordinary month says nothing', !(await whyText()), await whyText())
  await open(last, '3m')
  check('nor does a longer range', !(await whyText()), await whyText())

  await S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    const limits = { Rent: 12000, Shopping: 2000, Food: 3000, Transpo: 1000 }
    for (const c of await db.categories.toArray()) if (c.type === 'expense' && limits[c.name]) await db.categories.update(c.id, { budget: limits[c.name] })
  })()`)
  await open(last)
  t = await whyText()
  f = figures(t)
  check(
    'with limits, it is about the limits',
    /over your limits/.test(t) && /Your other limits had ₱220 left/.test(t),
    t,
  )
  check('and still adds up', f.rows.reduce((s, n) => s + n, 0) + f.rest === f.title, JSON.stringify(f))
  check('nothing in that is cut off either', !(await cut()), await cut())
  await S.shot(`why-limits-${tag}.png`)

  const errors = S.consoleLog.filter(l => l.type === 'error' || l.type === 'exception')
  check('nothing logged as an error', errors.length === 0, JSON.stringify(errors.slice(0, 3)))
} catch (e) {
  check('ran to the end', false, e.message)
}
await S.close()
process.exit()
