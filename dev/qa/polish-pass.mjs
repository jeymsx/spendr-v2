// The December 2026 polish pass (docs/reviews/emil-pass-2026-12.md): the
// fixes a person would see, at phone and computer sizes. THEME=dark for dark.
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'

const BASE = APP
const THEME = process.env.THEME ?? 'light'
const s = await session()
const ev = x => s.evaluate(x)
const text = () => ev(`document.body.innerText.replace(/\\s+/g, ' ')`)
const phone = (width = 393) =>
  s.send('Emulation.setDeviceMetricsOverride', { width, height: 852, deviceScaleFactor: 2, mobile: true })
const go = async (path, ready) => {
  await s.send('Page.navigate', { url: BASE + path })
  await s.until(ready, 60000)
  await s.sleep(1200)
}

try {
  await phone()
  await go('/', `document.querySelector('#root')?.children.length`)
  const version = await ev(`(async () => (await import('/src/features/settings/lib/release.ts')).APP_VERSION)()`).catch(
    () => '0.0.0',
  )
  await ev(seedIdb({ version }))
  await ev(
    `localStorage.setItem('spendr-view-mode', 'mobile'); localStorage.setItem('spendr-theme', ${JSON.stringify(THEME)})`,
  )

  /* A goal saved one and a half times over, a card over its limit, and a
     net worth in the tens of millions. */
  await ev(`(async () => {
    const db = (await import('/src/db/db.ts')).default
    const now = new Date().toISOString()
    await db.goals.add({ name: 'Laptop', icon: '', target: 12000, accounts: ['Maya Savings'], priority: 0, syncId: crypto.randomUUID(), updatedAt: now })
    await db.accounts.add({ name: 'Over Card', type: 'credit', balance: 0, creditLimit: 5000, cutoffDate: 20, dueDate: 5, minimumPayment: 0, currency: 'PHP', color: '#0f766e', sort_order: 9, syncId: crypto.randomUUID(), updatedAt: now })
    await db.balances.put({ account: 'Over Card', balance: 0 })
    await db.transactions.bulkAdd([
      { txId: crypto.randomUUID(), type: 'expense', amount: 6200, category: 'Shopping', account: 'Over Card', description: 'Phone', date: now, updatedAt: now },
      { txId: crypto.randomUUID(), type: 'inflow', amount: 12300000, category: 'Salary', account: 'BPI', description: 'Property sale', date: now, updatedAt: now },
    ])
    const { applyBalanceEffects } = await import('/src/db/balances.ts')
    await applyBalanceEffects(await db.transactions.where('account').anyOf(['Over Card', 'BPI']).filter(t => t.amount >= 6200).toArray())
  })()`)

  // 1. Home: the headline fits its card at 393 and at 360.
  for (const w of [393, 360]) {
    await phone(w)
    await go('/', `/Net worth|Balance/i.test(document.body.innerText)`)
    // Show the figure if the seed left balances hidden.
    await ev(`document.querySelector('[aria-label="Show balance"]')?.click()`)
    await s.sleep(400)
    const fit = await ev(`(() => {
      const fig = document.querySelector('.text-4xl.tabular-nums.whitespace-nowrap')
      const box = fig?.parentElement
      if (!fig || !box) return null
      return { fig: Math.round(fig.getBoundingClientRect().right), box: Math.round(box.getBoundingClientRect().right), text: fig.textContent }
    })()`)
    s.check(`home ${w}: the net worth fits its card`, !!fit && fit.fig <= fit.box + 1, JSON.stringify(fit))
    await s.shot(`polish-home-${w}-${THEME}.png`)
  }

  /* 2. Goals. A goal never holds more than its target today (the rest of
     an account stays unassigned), so the lapped ring is covered by its unit
     test rather than here; this is the grid as it looks. */
  await phone()
  await go('/goals', `/Laptop/.test(document.body.innerText)`)
  await s.shot(`polish-goals-${THEME}.png`)

  // 3. Accounts: a card over its limit says "over", never a negative "left".
  await go('/accounts', `/Over Card/.test(document.body.innerText)`)
  const t3 = await text()
  s.check(
    'accounts: an over-limit card reads "over"',
    /₱1\.2K over/.test(t3),
    (t3.match(/[^ ]+ (over|left)/g) ?? []).join(' | '),
  )
  s.check('accounts: no negative "left"', !/−₱[\d.,]+K? left/.test(t3))
  await s.shot(`polish-accounts-${THEME}.png`)

  /* 4. A sheet caught on its way up turns round from where it is, instead of
     jumping to fully open first (the keyframe it used to run). Animations
     run at a tenth of their speed, since a headless tab skips frames. */
  await go('/goals', `document.querySelector('[aria-label="Change funding order"]')`)
  const top = () =>
    ev(
      `(() => { const p = document.querySelector('.sheet-panel, .sheet-panel-exit'); return p ? Math.round(p.getBoundingClientRect().top) : null })()`,
    )
  await s.send('Animation.enable')
  await s.send('Animation.setPlaybackRate', { playbackRate: 0.1 })
  await ev(`document.querySelector('[aria-label="Change funding order"]').click()`)
  await s.sleep(900)
  const rest = await ev(`document.querySelector('.sheet-panel')?.offsetTop ?? null`)
  const mid = await top()
  await ev(`document.querySelector('.sheet-overlay').click()`)
  await s.sleep(120)
  const after = await top()
  s.check(
    'sheet: caught mid-rise, it turns round without snapping open',
    mid !== null && after !== null && mid > rest + 40 && after >= mid - 4,
    JSON.stringify({ rest, mid, after }),
  )
  await s.send('Animation.setPlaybackRate', { playbackRate: 1 })
  await s.sleep(800)

  // 5. Bills: the tabs are 36px tall and do not overshoot.
  await go('/recurring', `document.querySelector('[aria-pressed]')`)
  const tab = await ev(
    `(() => { const b = document.querySelector('button[aria-pressed]'); return b ? Math.round(b.getBoundingClientRect().height) : 0 })()`,
  )
  s.check('bills: tabs are 36px tall', tab >= 36, `${tab}px`)
  await s.shot(`polish-bills-${THEME}.png`)

  // 6. The computer.
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await ev(`localStorage.setItem('spendr-view-mode', 'desktop'); localStorage.setItem('spendr-sidebar', 'open')`)
  await go('/transactions', `document.querySelector('table')`)
  const sel = await ev(`(() => {
    const cell = document.querySelector('table td')
    const btn = document.querySelector('button')
    return { cell: getComputedStyle(cell).userSelect, button: getComputedStyle(btn).userSelect }
  })()`)
  s.check('desktop: table text can be selected', sel.cell === 'text' || sel.cell === 'auto', JSON.stringify(sel))
  s.check('desktop: buttons cannot', sel.button === 'none', JSON.stringify(sel))
  await s.shot(`polish-desktop-transactions-${THEME}.png`)

  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))`)
  await s.until(`document.querySelector('.d-palette')`, 5000).catch(() => {})
  const anims = await ev(
    `(() => { const p = document.querySelector('.d-palette'); return p ? p.getAnimations().length : -1 })()`,
  )
  s.check('desktop: the palette opens without animating', anims === 0, `${anims} animations`)
  await s.shot(`polish-desktop-palette-${THEME}.png`)
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`)

  await go('/goals', `/Laptop/.test(document.body.innerText)`)
  await s.shot(`polish-desktop-goals-${THEME}.png`)

  const errs = s.consoleLog.filter(l => l.type === 'exception' || l.type === 'error')
  s.check('no console errors', errs.length === 0, errs.map(e => e.text.slice(0, 200)).join(' | '))
} finally {
  await s.close()
}
