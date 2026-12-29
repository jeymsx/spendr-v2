// A second account at a bank you already use: the bank picked, the name its own, under the first.
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'
const THEME = process.env.THEME ?? 'light'
const s = await session()
const ev = x => s.evaluate(x)
const text = () => ev(`document.body.innerText.replace(/\\s+/g, ' ')`)
const phone = { width: 393, height: 852, deviceScaleFactor: 2, mobile: true }
const desktop = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }
const rows = () =>
  ev(
    `(async () => (await (await import('/src/db/db.ts')).default.accounts.toArray()).map(a => ({ name: a.name, bank: a.bank, parentName: a.parentName, balance: a.balance })))()`,
  )
/** Presses the button that says this, wherever it is on the page. */
const press = async words => {
  const hit = await ev(
    `(() => { const b = [...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.innerText.trim() === ${JSON.stringify(words)} || b.getAttribute('aria-label') === ${JSON.stringify(words)})).at(-1); b?.click(); return !!b })()`,
  )
  if (!hit) s.check(`there is a "${words}" to press`, false)
  await s.sleep(900)
}
const type = async (selector, value) => {
  await ev(
    `(() => { const i = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event('input', { bubbles: true })) })()`,
  )
  await s.sleep(300)
}
const wide = () => ev(`document.documentElement.scrollWidth <= innerWidth`)
const nameField = '#new-account-name'
try {
  await s.send('Emulation.setDeviceMetricsOverride', phone)
  await s.send('Page.navigate', { url: APP + '/' })
  await s.until(`document.querySelector('#root')?.children.length`, 60000)
  await s.sleep(1500)
  const version = await ev(`(async () => (await import('/src/features/settings/lib/release.ts')).APP_VERSION)()`)
  await ev(seedIdb({ version }))
  await ev(`(async () => {
    localStorage.setItem('spendr-theme', ${JSON.stringify(THEME)})
    const db = (await import('/src/db/db.ts')).default
    await db.accounts.add({ name: 'GoTyme', type: 'bank', balance: 5000, opening: 5000, currency: 'PHP', color: '#14b8a6', sort_order: 9, syncId: crypto.randomUUID(), updatedAt: new Date().toISOString() })
    await db.balances.put({ account: 'GoTyme', balance: 5000 })
    // Every badge is already had, so none is celebrated over the pages.
    const { ACHIEVEMENTS } = await import('/src/features/achievements/lib/achievements.ts')
    await db.badges.bulkPut(ACHIEVEMENTS.map(a => ({ key: a.key, earnedAt: new Date().toISOString(), silent: true })))
  })()`)

  for (const [layout, size, mode, made] of [
    ['phone', phone, 'mobile', 'Travel Fund'],
    ['desktop', desktop, 'desktop', 'Rainy day'],
  ].filter(([l]) => !process.env.LAYOUT || process.env.LAYOUT === l)) {
    const is = what => `${layout}: ${what}`
    const shot = what => s.shot(`account-bank-${layout}-${what}-${THEME}.png`)
    await s.send('Emulation.setDeviceMetricsOverride', size)
    await ev(`localStorage.setItem('spendr-view-mode', ${JSON.stringify(mode)})`)
    await s.send('Page.navigate', { url: APP + '/accounts/new' })
    await s.until(`document.querySelector('input[placeholder^="Search banks"]')`, 60000)
    await s.sleep(1500)
    s.check(is('Continue is there before anything is picked'), /Continue without a bank/.test(await text()))

    // 1. The bank already used can be picked, and goes on.
    await press('GoTyme')
    s.check(is('no complaint about the bank'), !/already have an account/.test(await text()))
    await shot('bank')
    await press('Continue')
    s.check(is('the name is left for you'), (await ev(`document.querySelector('${nameField}')?.value`)) === '')
    s.check(is('and it says why'), /You already have an account called GoTyme/.test(await text()))
    s.check(is('it offers the one you have'), /Add under GoTyme/.test(await text()))
    s.check(is('nothing is wider than the screen'), await wide())
    await shot('name')

    // 2. Only the name has to be new.
    await type(nameField, 'gotyme')
    await press('Continue')
    s.check(is('a name in use is refused'), /You already have an account with this name/.test(await text()))
    await shot('taken')
    await type(nameField, made)
    await press('Add under GoTyme')
    await shot('under')
    await press('Continue')
    const face = await text()
    s.check(is('the card says both'), face.includes(`${made} · GoTyme`), face.slice(0, 200))
    await shot('card')
    await press('Add account')
    await s.sleep(1200)
    const got = (await rows()).find(a => a.name === made)
    s.check(
      is('saved with its bank and its parent'),
      got?.bank === 'GoTyme' && got?.parentName === 'GoTyme',
      JSON.stringify(got),
    )

    // 3. Accounts shows both, and the group.
    await s.send('Page.navigate', { url: APP + '/accounts' })
    await s.until(`document.body.innerText.includes(${JSON.stringify(made)})`, 60000)
    await s.sleep(1500)
    await ev(
      `[...document.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.includes(${JSON.stringify(made)})).at(-1)?.scrollIntoView({ block: 'center' })`,
    )
    await s.sleep(500)
    s.check(is('Accounts has it'), (await text()).includes(made))
    s.check(is('and is no wider than the screen'), await wide())
    await shot('accounts')

    // 4. Its Edit has the bank, and a rename keeps it.
    const id = await ev(
      `(async () => (await (await import('/src/db/db.ts')).default.accounts.where('name').equals(${JSON.stringify(made)}).first()).id)()`,
    )
    await s.send('Page.navigate', { url: `${APP}/accounts/${id}` })
    await s.until(`document.body.innerText.includes(${JSON.stringify(made)})`, 60000)
    await s.sleep(1500)
    await shot('detail')
    await s.send('Page.navigate', { url: `${APP}/accounts/${id}/edit` })
    await s.until(`/Customise card/.test(document.body.innerText)`, 60000)
    await s.sleep(1500)
    s.check(is('Edit has the bank'), /Bank GoTyme/.test(await text()))
    await shot('edit')
    await press('Bank: GoTyme')
    s.check(is('and every bank to change it to'), (await ev(`!!document.querySelector('.sheet-panel input')`)) === true)
    await shot('picker')

    // 5. A picker says which bank it is.
    await s.send('Page.navigate', { url: APP + '/transfer' })
    await s.until(`document.querySelector('[aria-label^="Transfer from"]')`, 20000)
    await s.sleep(1500)
    await ev(`document.querySelector('[aria-label^="Transfer from"]')?.click()`)
    await s.sleep(1000)
    s.check(is('the account picker says both'), (await text()).includes(`${made} · GoTyme`))
    await shot('choose')
  }

  // 6. The parent renamed: both stay inside it, and still at the bank.
  await ev(`(async () => {
    const db = (await import('/src/db/db.ts')).default
    const { saveAccountEdit } = await import('/src/features/accounts/lib/accountFormWrites.ts')
    const a = await db.accounts.where('name').equals('GoTyme').first()
    await saveAccountEdit({ id: a.id, oldName: 'GoTyme', cleanName: 'Everyday', data: { name: 'Everyday', bank: 'GoTyme' }, adjustDiff: 0, newBal: 0, owedChange: 0, currency: 'PHP' })
  })()`)
  const after = await rows()
  s.check(
    'a renamed parent keeps the accounts inside it',
    after.filter(a => a.parentName === 'Everyday').length === (process.env.LAYOUT ? 1 : 2) &&
      !after.some(a => a.parentName === 'GoTyme'),
    JSON.stringify(after),
  )

  const errs = s.consoleLog.filter(l => l.type === 'exception' || l.type === 'error')
  s.check('no console errors', errs.length === 0, errs.map(e => e.text.slice(0, 200)).join(' | '))
} finally {
  await s.close()
}
