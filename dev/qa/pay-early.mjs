// Paying a card early: a plan's later months paid off before their statements close.
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'
const BASE = APP
const THEME = process.env.THEME ?? 'light'
const s = await session()
const ev = x => s.evaluate(x)
const text = () => ev(`document.body.innerText.replace(/\\s+/g, ' ')`)
const chips = () =>
  ev(
    `[...document.querySelectorAll('.sheet-panel button')].map(b => b.textContent.replace(/\\s+/g, ' ').trim()).filter(t => / · /.test(t))`,
  )
try {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await s.send('Page.navigate', { url: BASE + '/' })
  await s.until(`document.querySelector('#root')?.children.length`, 60000)
  await s.sleep(2000)
  const version = await ev(`(async () => (await import('/src/features/settings/lib/release.ts')).APP_VERSION)()`).catch(
    () => '0.0.0',
  )
  await ev(seedIdb({ version }))

  /* SPayLater, a cycle from the 26th, due on the 5th, with a three-month
     plan: one month on the statement that has closed (paid), one on the
     statement running, one on the statement after. */
  const card = await ev(`(async () => {
    const db = (await import('/src/db/db.ts')).default
    const { getCycleRange, cutoffDayOf } = await import('/src/features/accounts/lib/creditCycle.ts')
    const acct = { name: 'SPayLater', type: 'credit', balance: 0, creditLimit: 20000, cutoffDate: 26, dueDate: 5, minimumPayment: 0, currency: 'PHP', color: '#a6361f', sort_order: 9, syncId: crypto.randomUUID(), updatedAt: new Date().toISOString() }
    const id = await db.accounts.add(acct)
    await db.balances.put({ account: 'SPayLater', balance: 0 })
    const { cycleStart, cycleEnd } = getCycleRange(cutoffDayOf(acct), new Date())
    const plan = crypto.randomUUID()
    const rows = [0, 1, 2].map(i => ({
      txId: crypto.randomUUID(), type: 'expense', amount: 3000, category: 'Shopping', account: 'SPayLater',
      description: 'Air fryer (' + (i + 1) + '/3)', installmentId: plan,
      date: new Date(cycleStart.getFullYear(), cycleStart.getMonth() + i, cycleStart.getDate() + 1, 12).toISOString(),
      updatedAt: new Date().toISOString(),
    }))
    await db.transactions.bulkAdd(rows)
    const paidOn = new Date(cycleEnd.getTime() + 60 * 60 * 1000)
    await db.transactions.add({ txId: crypto.randomUUID(), type: 'transfer', category: 'Transfer', description: 'Card payment', fromAccount: 'BPI', toAccount: 'SPayLater', amount: 3000, date: (paidOn < new Date() ? paidOn : new Date()).toISOString(), updatedAt: new Date().toISOString() })
    return id
  })()`)

  // 1. The computer: Pay card offers the next statement and the full balance.
  await ev(
    `localStorage.setItem('spendr-view-mode', 'desktop'); localStorage.setItem('spendr-sidebar', 'open'); localStorage.setItem('spendr-theme', ${JSON.stringify(THEME)})`,
  )
  await s.send('Page.navigate', { url: BASE + '/accounts/' + card })
  await s.until(`/Pay card/.test(document.body.innerText)`, 60000)
  await s.sleep(1200)
  await s.clickText('Pay card')
  await s.until(`document.querySelector('.sheet-panel')`, 5000)
  await s.sleep(700)
  const webChips = await chips()
  s.check(
    'desktop: the sheet offers Next statement',
    webChips.some(c => /^Next statement · ₱3,000\.00$/.test(c)),
    webChips.join(' | '),
  )
  s.check(
    'desktop: and Full balance',
    webChips.some(c => /^Full balance · ₱6,000\.00$/.test(c)),
    webChips.join(' | '),
  )
  await s.shot(`pay-early-desktop-${THEME}.png`)

  // 2. The phone: Pay early under Current cycle, with nothing owed.
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await ev(`localStorage.setItem('spendr-view-mode', 'mobile')`)
  await s.send('Page.navigate', { url: BASE + '/accounts/' + card })
  await s.until(`/Current cycle/.test(document.body.innerText)`, 60000)
  await s.sleep(1500)
  let t = await text()
  s.check('phone: Pay early shows with nothing owed', /Pay early/.test(t))
  s.check('phone: and Make a payment does not', !/Make a payment/.test(t))
  await s.shot(`pay-early-phone-before-${THEME}.png`)
  await s.clickText('Pay early')
  await s.until(`document.querySelector('.sheet-panel')`, 5000)
  await s.sleep(900)
  const phoneChips = await chips()
  s.check(
    'phone: the sheet offers Next statement and Full balance',
    phoneChips.some(c => /^Next statement · ₱3,000\.00$/.test(c)) &&
      phoneChips.some(c => /^Full balance · ₱6,000\.00$/.test(c)),
    phoneChips.join(' | '),
  )
  await s.clickText(phoneChips.find(c => /^Full balance/.test(c)) ?? 'Full balance')
  await s.sleep(300)
  const hero = await ev(`document.querySelector('.sheet-panel input')?.value`)
  s.check('phone: Full balance fills the amount', /^₱?6,?000(\.00)?$/.test(hero ?? ''), hero)
  await s.shot(`pay-early-sheet-${THEME}.png`)

  // 3. Pay it (what the swipe calls), then the page holds it as paid ahead.
  await ev(
    `(async () => { const { postCardPayment } = await import('/src/db/txHelpers.ts'); await postCardPayment({ cardName: 'SPayLater', fromName: 'BPI', amount: 6000 }) })()`,
  )
  await s.clickText('Cancel')
  await s.sleep(1200)
  await s.until(`/paid ahead/.test(document.body.innerText)`, 8000)
  t = await text()
  s.check(
    'phone: the page says it is paid ahead and covers the bill',
    /₱6,000\.00 paid ahead, covers this bill/.test(t),
    t.match(/Current cycle.{0,200}/)?.[0],
  )
  s.check('phone: Pay early goes once nothing is owed', !/Pay early/.test(t))
  await s.shot(`pay-early-phone-after-${THEME}.png`)

  // 4. The card on Accounts no longer says a due date.
  await ev(`history.pushState(null, '', '/accounts'); dispatchEvent(new PopStateEvent('popstate'))`)
  await s.until(`[...document.querySelectorAll('.acct-card')].some(c => /SPayLater/.test(c.textContent))`, 10000)
  await s.sleep(800)
  const face = await ev(
    `[...document.querySelectorAll('.acct-card')].find(c => /SPayLater/.test(c.textContent))?.innerText.replace(/\\s+/g, ' ')`,
  )
  s.check('the card face has no due date', !/Due /.test(face ?? ''), face)

  // 5. Nothing on Recurring or in the forecast asks for it.
  const bills = await ev(`(async () => {
    const db = (await import('/src/db/db.ts')).default
    const { creditCardBills } = await import('/src/features/accounts/lib/creditBills.ts')
    return creditCardBills({ accounts: await db.accounts.toArray(), transactions: await db.transactions.toArray() }).filter(b => b.name === 'SPayLater').length
  })()`)
  s.check('no card bill for it', bills === 0, `${bills} bills`)

  const errs = s.consoleLog.filter(l => l.type === 'exception' || l.type === 'error')
  s.check('no console errors', errs.length === 0, errs.map(e => e.text.slice(0, 200)).join(' | '))
} finally {
  await s.close()
}
