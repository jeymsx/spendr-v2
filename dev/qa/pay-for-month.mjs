// Paying installment months before they are billed: each comes off its own bill.
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'
const THEME = process.env.THEME ?? 'light'
const s = await session()
const ev = x => s.evaluate(x)
const text = () => ev(`document.body.innerText.replace(/\\s+/g, ' ')`)
const panel = () => ev(`[...document.querySelectorAll('.sheet-panel')].at(-1)?.innerText.replace(/\\s+/g, ' ')`)
const phone = { width: 393, height: 852, deviceScaleFactor: 2, mobile: true }
const desktop = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }
try {
  await s.send('Emulation.setDeviceMetricsOverride', phone)
  await s.send('Page.navigate', { url: APP + '/' })
  await s.until(`document.querySelector('#root')?.children.length`, 60000)
  await s.sleep(1500)
  const version = await ev(`(async () => (await import('/src/features/settings/lib/release.ts')).APP_VERSION)()`)
  await ev(seedIdb({ version }))
  await ev(
    `localStorage.setItem('spendr-view-mode', 'mobile'); localStorage.setItem('spendr-theme', ${JSON.stringify(THEME)})`,
  )

  /* A three-month plan on a card whose last statement has closed: its second
     month on that statement, its third on the one running. */
  const card = await ev(`(async () => {
    const db = (await import('/src/db/db.ts')).default
    const { getCycleRange } = await import('/src/features/accounts/lib/creditCycle.ts')
    const id = await db.accounts.add({ name: 'PayLater', type: 'credit', balance: 0, creditLimit: 20000, cutoffDate: 26, dueDate: 5, minimumPayment: 0, currency: 'PHP', color: '#a6361f', sort_order: 9, syncId: crypto.randomUUID(), updatedAt: new Date().toISOString() })
    await db.balances.put({ account: 'PayLater', balance: 0 })
    const { cycleStart } = getCycleRange(26, new Date())
    const on = (m, d) => new Date(cycleStart.getFullYear(), cycleStart.getMonth() + m, cycleStart.getDate() + d, 12).toISOString()
    const row = r => ({ currency: 'PHP', category: 'Shopping', updatedAt: new Date().toISOString(), ...r })
    await db.transactions.bulkAdd([
      ...[0, 1, 2].map(i => row({ txId: 'kettle-' + (i + 1), type: 'expense', amount: 500, account: 'PayLater', description: 'Electric kettle (' + (i + 1) + '/3)', date: on(i - 1, 3) })),
      row({ txId: 'bag', type: 'expense', amount: 2500, account: 'PayLater', description: 'Canvas bag', date: on(0, 14) }),
      row({ txId: 'first', type: 'transfer', amount: 500, category: null, fromAccount: 'BPI', toAccount: 'PayLater', date: on(0, 1) }),
      row({ txId: 'early', type: 'transfer', amount: 500, category: null, fromAccount: 'BPI', toAccount: 'PayLater', date: on(0, 2), settles: [{ syncId: null, txId: 'kettle-2', delta: 500 }] }),
    ])
    return id
  })()`)

  // 1. The bill: its own month counted as paid, on the bar and in the list.
  const open = async () => {
    await s.send('Page.navigate', { url: `${APP}/accounts/${card}` })
    await s.until(`/Left to pay/.test(document.body.innerText)`, 60000)
    await s.sleep(1500)
  }
  await open()
  let t = await text()
  s.check('the bill is short by its own month', /Left to pay ₱2,500\.00/.test(t), t.match(/Left to pay.{0,60}/)?.[0])
  s.check(
    'and says it was paid early',
    /₱500\.00 paid early ₱3,000\.00 total/.test(t),
    t.match(/total.{0,10}|.{30}paid.{40}/)?.[0],
  )
  s.check('the payment is listed under the charges', /1 payment \+₱500\.00/.test(t))
  await s.shot(`pay-for-month-before-${THEME}.png`)

  // 2. The sheet: pick the last month.
  await s.clickText('Make a payment')
  await s.until(`document.querySelector('.sheet-panel')`, 5000)
  await s.sleep(800)
  s.check('the sheet asks what it is for', /The card’s bill Paying for/.test(await panel()), await panel())
  await s.clickText('The card’s bill')
  await s.sleep(900)
  const list = await panel()
  s.check('it offers the month not billed yet', /kettle \(3\/3\)/i.test(list.replace(/\s+/g, ' ')), list)
  s.check('and not the ones already billed', !/\(1\/3\)|\(2\/3\)/.test(list), list)
  await s.shot(`pay-for-month-pick-${THEME}.png`)
  await ev(
    `[...document.querySelectorAll('.sheet-panel')].at(-1).querySelectorAll('button').forEach(b => { if (/3\\/3/.test(b.textContent)) b.click() })`,
  )
  await s.sleep(900)
  const hero = await ev(`document.querySelector('.sheet-panel input')?.value`)
  s.check('its amount is filled in', /^₱?500(\.00)?$/.test(hero ?? ''), hero)
  await s.shot(`pay-for-month-sheet-${THEME}.png`)

  // 3. Paid (what the swipe calls): this bill does not move, and the next one has it.
  await ev(
    `(async () => { const { postCardPayment } = await import('/src/db/txHelpers.ts'); await postCardPayment({ cardName: 'PayLater', fromName: 'BPI', amount: 500, forTxId: 'kettle-3' }) })()`,
  )
  await open()
  t = await text()
  s.check('this bill has not moved', /Left to pay ₱2,500\.00/.test(t), t.match(/Left to pay.{0,60}/)?.[0])
  await s.clickText('Current cycle')
  await s.sleep(900)
  s.check('the next bill lists the payment', ((await text()).match(/1 payment \+₱500\.00/g) ?? []).length === 2)
  await s.shot(`pay-for-month-after-${THEME}.png`)

  // 4. Statement history says the same, and the computer does too.
  await s.send('Page.navigate', { url: `${APP}/accounts/${card}/statements` })
  await s.until(`/Charged this cycle|Due/.test(document.body.innerText)`, 60000)
  await s.sleep(1200)
  await s.shot(`pay-for-month-history-${THEME}.png`)
  await s.send('Emulation.setDeviceMetricsOverride', desktop)
  await ev(`localStorage.setItem('spendr-view-mode', 'desktop')`)
  await s.send('Page.navigate', { url: `${APP}/accounts/${card}` })
  await s.until(`/Pay card/.test(document.body.innerText)`, 60000)
  await s.sleep(1500)
  t = await text()
  s.check('the computer shows the same figure', /Statement ₱2,500\.00/i.test(t), t.match(/Statement.{0,40}/)?.[0])
  await s.shot(`pay-for-month-desktop-${THEME}.png`)

  const errs = s.consoleLog.filter(l => l.type === 'exception' || l.type === 'error')
  s.check('no console errors', errs.length === 0, errs.map(e => e.text.slice(0, 200)).join(' | '))
} finally {
  await s.close()
}
