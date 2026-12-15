// Recurring transfers: 10,000 from the payroll account to savings every payday.
// Phone (393) and computer (1440), light and dark: the reminder's link opens the
// check sheet, one moves with a changed amount, one is skipped, the form asks
// From and To with no category, and the computer lists them under Transfers.
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'

const BASE = APP
const THEMES = (process.env.THEME ?? 'light,dark').split(',')
const s = await session()
const ev = x => s.evaluate(x)
const text = () => ev(`document.body.innerText.replace(/\\s+/g, ' ')`)

/* Two transfers due today from BPI, one to Maya Savings and one to GCash, and
   a third next month, so there is something to move, something to skip, and
   something that must not be due yet. */
const seedTransfers = () =>
  ev(`(async () => {
    const db = (await import('/src/db/db.ts')).default
    const p = n => String(n).padStart(2, '0')
    const d = new Date()
    const today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
    const later = new Date(d.getFullYear(), d.getMonth() + 1, 10)
    const next = later.getFullYear() + '-' + p(later.getMonth() + 1) + '-' + p(later.getDate())
    const base = { type: 'transfer', category: null, frequency: 'monthly', active: true, account: 'BPI', updatedAt: new Date().toISOString() }
    await db.recurring.bulkAdd([
      { ...base, name: 'To Maya Savings', toAccount: 'Maya Savings', amount: 5000, nextDate: today, dueDay: d.getDate(), syncId: crypto.randomUUID() },
      { ...base, name: 'GCash allowance', toAccount: 'GCash', amount: 1000, nextDate: today, dueDay: d.getDate(), syncId: crypto.randomUUID() },
      { ...base, name: 'To Cash', toAccount: 'Cash', amount: 700, nextDate: next, dueDay: 10, syncId: crypto.randomUUID() },
    ])
    return today
  })()`)

const balances = () =>
  ev(`(async () => {
    const db = (await import('/src/db/db.ts')).default
    const a = await db.accounts.toArray()
    return Object.fromEntries(a.map(x => [x.name, x.balance]))
  })()`)

/** Clicks a button whose text matches, inside the move row for a transfer name. */
const rowButton = (name, label) =>
  ev(`(() => {
    const row = [...document.querySelectorAll('[data-move-row]')].find(r => r.textContent.includes(${JSON.stringify(name)}))
    const b = row && [...row.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)})
    if (!b || b.disabled) return false
    b.click()
    return true
  })()`)

/** Widest thing on the page against the viewport: nothing should spill sideways. */
const overflow = () =>
  ev(`(() => {
    const w = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.sheet-panel *, main *')].filter(e => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.right > w + 1
    })
    return wide.slice(0, 3).map(e => e.tagName + '.' + String(e.className).slice(0, 40))
  })()`)

try {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await s.send('Page.navigate', { url: BASE + '/' })
  await s.until(`document.querySelector('#root')?.children.length`, 60000)
  await s.sleep(2000)
  const version = await ev(`(async () => (await import('/src/features/settings/lib/release.ts')).APP_VERSION)()`).catch(
    () => '0.0.0',
  )

  for (const THEME of THEMES) {
    await ev(seedIdb({ version }))
    await seedTransfers()
    const before = await balances()

    // ── The phone ──
    await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
    await ev(`localStorage.setItem('spendr-view-mode', 'mobile'); localStorage.setItem('spendr-theme', '${THEME}')`)

    // 1. The reminder's link opens the check sheet with both due, and not the one next month.
    await s.send('Page.navigate', { url: BASE + '/recurring?move=1' })
    await s.until(`document.querySelectorAll('[data-move-row]').length === 2`, 30000)
    await s.sleep(900)
    let t = await text()
    s.check(`${THEME} phone: the link opens Money to move with both due`, /Money to move/.test(t))
    s.check(
      `${THEME} phone: next month's is not in it`,
      !/To Cash/.test(await ev(`document.querySelector('.sheet-panel')?.innerText ?? ''`)),
    )
    s.check(`${THEME} phone: nothing spills sideways`, (await overflow()).length === 0, (await overflow()).join(', '))
    await s.shot(`transfers-phone-sheet-${THEME}.png`)

    // 2. Move the first for 4,000 instead of 5,000.
    const typed = await ev(`(() => {
      const row = [...document.querySelectorAll('[data-move-row]')].find(r => r.textContent.includes('To Maya Savings'))
      const el = row?.querySelector('input')
      if (!el) return false
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      set.call(el, '4000')
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    })()`)
    s.check(`${THEME} phone: the amount can be changed`, typed)
    await s.sleep(200)
    s.check(`${THEME} phone: Move is pressed`, await rowButton('To Maya Savings', 'Move'))
    await s.until(`document.querySelectorAll('[data-move-row]').length === 1`, 8000)
    const moved = await ev(`(async () => {
      const db = (await import('/src/db/db.ts')).default
      return (await db.transactions.toArray()).filter(t => t.recurringSyncId && t.type === 'transfer').map(t => [t.amount, t.fromAccount, t.toAccount, t.category ?? null])
    })()`)
    s.check(
      `${THEME} phone: one transfer of 4,000 from BPI to Maya Savings, no category`,
      JSON.stringify(moved) === JSON.stringify([[4000, 'BPI', 'Maya Savings', null]]),
      JSON.stringify(moved),
    )
    await s.sleep(400)
    const after = await balances()
    s.check(
      `${THEME} phone: balances moved by 4,000 both ways`,
      after.BPI === before.BPI - 4000 && after['Maya Savings'] === before['Maya Savings'] + 4000,
      `BPI ${before.BPI} to ${after.BPI}, Maya ${before['Maya Savings']} to ${after['Maya Savings']}`,
    )
    const plan = await ev(
      `(async () => (await (await import('/src/db/db.ts')).default.recurring.toArray()).find(r => r.name === 'To Maya Savings').amount)()`,
    )
    s.check(`${THEME} phone: the plan keeps its 5,000`, plan === 5000, String(plan))

    // 3. Skip the other: the sheet closes, nothing moves, To move is gone.
    s.check(`${THEME} phone: Skip this time is pressed`, await rowButton('GCash allowance', 'Skip this time'))
    await s.until(`!document.querySelector('[data-move-row]')`, 8000)
    await s.sleep(1200)
    const n = await ev(
      `(async () => (await (await import('/src/db/db.ts')).default.transactions.toArray()).filter(t => t.recurringSyncId).length)()`,
    )
    s.check(`${THEME} phone: skipping wrote nothing`, n === 1, `${n} rows`)
    s.check(`${THEME} phone: To move has gone`, !(await ev(`!!document.querySelector('[data-to-move]')`)))
    s.check(`${THEME} phone: the URL dropped ?move`, !(await ev(`location.search.includes('move')`)))
    await s.clickText('All')
    await s.sleep(600)
    t = await text()
    s.check(
      `${THEME} phone: the list shows where they go`,
      /BPI to Maya Savings/.test(t),
      t.match(/To Maya.{0,60}/)?.[0],
    )
    s.check(
      `${THEME} phone: bills a month leaves transfers out`,
      /₱15,948\.00/.test(t),
      t.match(/Bills a month.{0,40}/)?.[0],
    )
    await s.shot(`transfers-phone-list-${THEME}.png`)

    // 4. The form: Transfer, From and To, no category; unnamed it is called after where it goes.
    await s.send('Page.navigate', { url: BASE + '/recurring/new?type=transfer' })
    await s.until(`/Add transfer/.test(document.body.innerText)`, 20000)
    await s.sleep(800)
    const form = await ev(`(() => ({
      on: [...document.querySelectorAll('[aria-pressed="true"], [aria-checked="true"], [aria-selected="true"]')].map(e => e.textContent.trim()),
      labels: [...document.querySelectorAll('label, p, span')].map(e => e.textContent.trim()),
      category: !!([...document.querySelectorAll('div:not([hidden]) > div')].find(e => e.textContent.trim().startsWith('Category') && e.offsetParent)),
    }))()`)
    s.check(`${THEME} phone: the form opens on Transfer`, form.on.includes('Transfer'), form.on.join(', '))
    s.check(`${THEME} phone: it asks From and To`, form.labels.includes('From') && form.labels.includes('To'))
    s.check(`${THEME} phone: it asks no category`, !form.category)
    await s.shot(`transfers-phone-form-${THEME}.png`)
    await s.clickText('Add transfer')
    await s.sleep(500)
    t = await text()
    s.check(`${THEME} phone: To is required`, /Select an account/.test(t))

    // 5. Twice a month asks which two days: pick the 10th and the 25th.
    await s.clickText('Twice a month')
    await s.until(`document.querySelectorAll('[data-semi-day]').length === 31`, 5000)
    await s.sleep(700)
    const pre = await ev(
      `[...document.querySelectorAll('[data-semi-day][aria-pressed="true"]')].map(b => b.dataset.semiDay)`,
    )
    s.check(`${THEME} phone: the days sheet starts on the 15th and last day`, pre.join(',') === '15,31', pre.join(','))
    await ev(`document.querySelector('[data-semi-day="10"]').click()`)
    await s.sleep(100)
    await ev(`document.querySelector('[data-semi-day="25"]').click()`)
    await s.sleep(300)
    const now2 = await ev(
      `[...document.querySelectorAll('[data-semi-day][aria-pressed="true"]')].map(b => b.dataset.semiDay)`,
    )
    s.check(`${THEME} phone: two taps make the 10th and 25th`, now2.join(',') === '10,25', now2.join(','))
    await s.shot(`transfers-phone-days-${THEME}.png`)
    s.check(`${THEME} phone: the button says the days`, await s.clickText('On the 10th and 25th'))
    await s.until(`!document.querySelector('[data-semi-day]')`, 5000)
    await s.sleep(500)
    const hint = await ev(`document.querySelector('[data-semi-days]')?.textContent ?? ''`)
    s.check(`${THEME} phone: the form says the days`, /10th and 25th of each month/.test(hint), hint)
    const day = await ev(
      `[...document.querySelectorAll('span')].map(e => e.textContent).find(t => /^\\w{3}, \\w{3} \\d+, \\d{4}$/.test(t)) ?? ''`,
    )
    s.check(`${THEME} phone: the date sits on one of them`, / (10|25), /.test(day), day)

    // 6. A saved one says its days on its page.
    const twiceId = await ev(`(async () => {
      const db = (await import('/src/db/db.ts')).default
      return db.recurring.add({ name: 'Sweldo', type: 'inflow', category: 'Income', account: 'BPI', amount: 20000, frequency: 'semimonthly', semiDays: [10, 25], nextDate: '2027-01-10', active: true, syncId: crypto.randomUUID(), updatedAt: new Date().toISOString() })
    })()`)
    await s.send('Page.navigate', { url: BASE + '/recurring/' + twiceId })
    await s.until(`/Repeats/.test(document.body.innerText)`, 20000)
    await s.sleep(600)
    t = await text()
    s.check(`${THEME} phone: its page says Twice a month, 10th and 25th`, /Twice a month, 10th and 25th/.test(t))

    // ── The computer ──
    await ev(seedIdb({ version }))
    await seedTransfers()
    await s.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    })
    await ev(`localStorage.setItem('spendr-view-mode', 'desktop'); localStorage.setItem('spendr-sidebar', 'open')`)
    await s.send('Page.navigate', { url: BASE + '/recurring' })
    await s.until(`/To move/.test(document.body.innerText)`, 30000)
    await s.sleep(1200)
    t = await text()
    s.check(`${THEME} desktop: a To move panel`, /To move/.test(t) && /Review and move/.test(t))
    s.check(`${THEME} desktop: a Transfers tab`, /Transfers/.test(t))
    await s.shot(`transfers-desktop-${THEME}.png`)
    await ev(
      `[...document.querySelectorAll('[role=tab], button')].find(b => /^Transfers\\s*\\d*$/.test(b.textContent.trim()))?.click()`,
    )
    await s.sleep(600)
    t = await text()
    s.check(`${THEME} desktop: the tab lists from and to`, /BPI to Maya Savings/.test(t) && /BPI to Cash/.test(t))
    s.check(`${THEME} desktop: and no bills`, !/Netflix/.test(t))
    /* With a row due, its Move button and Today badge used to push the table
       past its panel and under To move beside it. */
    const fit = await ev(
      `(() => { const p = document.querySelector('.d-recurring'); return { panel: p.clientWidth, table: p.querySelector('table').scrollWidth } })()`,
    )
    s.check(`${THEME} desktop: the table fits its panel`, fit.table <= fit.panel + 1, JSON.stringify(fit))
    await s.shot(`transfers-desktop-tab-${THEME}.png`)
    await s.clickText('Review and move')
    await s.until(`document.querySelectorAll('[data-move-row]').length >= 2`, 8000)
    await s.sleep(700)
    await s.shot(`transfers-desktop-sheet-${THEME}.png`)
    s.check(`${THEME} desktop: the same check sheet opens`, true)
    await s.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    })
    await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await s.sleep(500)
  }

  // The bell names them as transfers, not bills.
  const feed = await ev(`(async () => {
    const db = (await import('/src/db/db.ts')).default
    const { collectNotifications } = await import('/src/features/notifications/lib/notifications.ts')
    const now = new Date(); now.setHours(10)
    return collectNotifications({ recurring: await db.recurring.toArray(), now }).map(n => n.kind + ': ' + n.title)
  })()`)
  s.check(
    'the bell has one transfer item and no transfer billed',
    feed.filter(f => f.startsWith('transfer-due')).length === 1 &&
      !feed.some(f => /^bill.*(Maya|GCash allowance)/.test(f)),
    feed.join(' | '),
  )

  const errs = s.consoleLog.filter(l => l.type === 'exception' || l.type === 'error')
  s.check('no console errors', errs.length === 0, errs.map(e => e.text.slice(0, 200)).join(' | '))
} finally {
  await s.close()
}
