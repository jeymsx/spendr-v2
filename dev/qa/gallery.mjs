/* A picture of every screen, phone and computer, in all three looks: what the
   design system's Screens page shows (features/designSystem/lib/screens.ts).

     APP_PORT=5173 node dev/qa/gallery.mjs                 all of them, written into src/assets/gallery
     ON=phone LOOK=light ONLY=home,debts node dev/qa/gallery.mjs
     PART=1/4 ...                                          a quarter of them, to run four at once
     MISSING=1 ...                                         only the ones with no picture yet
     ACCENT=737373 ...                                     in another accent
     OUT=some/folder ...                                   somewhere else, to look before keeping

   The page's clock is set to one morning, and the sample data is worked out
   from it, so a screen that has not changed gives the same file, byte for
   byte, and a commit holds only what did. It also checks each screen while it
   is there: nothing past the right edge, nothing logged as an error. */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { APP, session, sleep } from './harness.mjs'

const DAY = '2026-12-18T10:24:00'
const OUT = resolve(process.env.OUT ?? 'src/assets/gallery')
const ON = (process.env.ON ?? 'phone,web').split(',')
const LOOK = process.env.LOOK?.split(',')
const ONLY = process.env.ONLY?.split(',')
const [PART, PARTS] = (process.env.PART ?? '1/1').split('/').map(Number)
/* The computer's is drawn at 1440 and kept at three quarters of that: still
   readable, at half the weight. */
const SIZE = { phone: { width: 393, height: 852, scale: 1 }, web: { width: 1440, height: 900, scale: 0.75 } }

/** Every page opens at DAY, its clock running from there. */
const CLOCK = `(() => {
  const Real = Date, off = new Real('${DAY}').getTime() - Real.now()
  class Then extends Real {
    constructor(...a) { a.length ? super(...a) : super(Real.now() + off) }
    static now() { return Real.now() + off }
    static [Symbol.hasInstance](x) { return x instanceof Real }
  }
  window.Date = Then
})()`

/** What the sample data leaves empty: bills with logos, a wish, a challenge under way, a trip. */
const EXTRAS = `(async () => {
  const { default: db } = await import('/src/db/db.ts')
  await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
  const stamp = new Date().toISOString(), day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
  const bill = (name, amount, nextDate, more = {}) => ({ syncId: 'g-' + name, name, type: 'expense', amount, frequency: 'monthly', account: 'GCash', category: 'Bills', active: true, nextDate, synced: 0, updatedAt: stamp, ...more })
  await db.recurring.bulkAdd([
    bill('Spotify', 169, day(-2)), bill('iCloud', 149, day(10)), bill('Google One', 119, day(3)), bill('YouTube Premium', 239, day(3)),
    bill('To savings', 5000, day(12), { type: 'transfer', category: '', account: 'BPI', toAccount: 'Maya Savings' }), bill('Gym', 1500, day(6), { active: false }),
  ])
  const wish = (name, price, more) => ({ syncId: 'g-' + name, name, price, status: 'waiting', createdAt: stamp, updatedAt: stamp, synced: 0, ...more })
  await db.wishes.bulkAdd([wish('Running shoes', 5495, { coolUntil: day(-1) }), wish('Headphones', 8990, { coolUntil: day(6) })])
  // A trip that is on, made of what was already logged on its days, so no total anywhere moves.
  await db.trips.add({ syncId: 'g-baguio', tag: 'baguio', start: day(-3), end: day(1), budget: 9000, currency: 'PHP', outside: false, createdAt: stamp, updatedAt: stamp, synced: 0 })
  const from = new Date(day(-3) + 'T00:00').toISOString()
  const onIt = await db.transactions.filter(t => t.type === 'expense' && t.date >= from && t.date <= stamp && !t.installmentId && !/Rent|Bills/.test(t.category ?? '')).toArray()
  for (const t of onIt) await db.transactions.update(t.id, { tags: ['baguio'] })
})()`

const S = await session()
try {
  await S.send('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK })
  await S.send('Page.navigate', { url: `${APP}/dev/seed-sample-data.html` })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  await S.evaluate(EXTRAS)
  const { SCREENS, LOOKS, NAMES } = JSON.parse(
    await S.evaluate(`(async () => {
      const { SCREENS, LOOKS } = await import('/src/features/designSystem/lib/screens.ts')
      const { default: db } = await import('/src/db/db.ts')
      const by = async t => Object.fromEntries((await db[t].toArray()).map(r => [r.name ?? r.title, r.id]))
      const tx = await db.transactions.orderBy('date').reverse().filter(t => t.type === 'expense').first()
      const note = (await db.notes.toArray()).find(n => n.pinned)
      const NAMES = { account: await by('accounts'), bill: await by('recurring'), goal: { '': (await db.goals.toArray())[0].id }, wish: { '': (await db.wishes.toArray())[0]?.id }, tx: { '': tx.id }, note: { '': note.id } }
      return JSON.stringify({ SCREENS, LOOKS, NAMES })
    })()`),
  )
  const shots = ON.flatMap(on =>
    LOOKS.filter(l => !LOOK || LOOK.includes(l.key)).flatMap(look =>
      SCREENS.filter(s => (!s.only || s.only === on) && (!ONLY || ONLY.includes(s.slug))).map(s => ({ on, look, s })),
    ),
  )
    .filter(({ on, look, s }) => !process.env.MISSING || !existsSync(join(OUT, `${on}-${s.slug}-${look.key}.webp`)))
    .filter((_, i) => i % PARTS === PART - 1)
  mkdirSync(OUT, { recursive: true })

  /** A page is there: no splash, no waiting for its code, and the same words
      half a second apart. The splash is a picture of nothing. */
  const words = () =>
    S.evaluate(
      `(() => { const r = document.getElementById('root'); return !document.getElementById('boot-splash') && r?.querySelector('button') && r.innerText.length > 40 ? r.innerText : '' })()`,
    ).catch(() => '')
  const settled = async () => {
    let last = ''
    for (let i = 0; i < 100; i++) {
      const now = await words()
      if (now && now === last) return true
      last = now
      await sleep(600)
    }
    return false
  }

  let was = '',
    fresh = true
  for (const { on, look, s } of shots) {
    const name = `${on}-${s.slug}-${look.key}`
    if (was !== on + look.key) {
      was = on + look.key
      fresh = true
      const { width, height } = SIZE[on]
      await S.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: on === 'phone',
      })
      await S.send('Emulation.setTouchEmulationEnabled', { enabled: on === 'phone' })
      await S.evaluate(
        `localStorage.setItem('spendr-view-mode', '${on === 'phone' ? 'phone' : 'desktop'}'); localStorage.setItem('spendr-theme', '${look.theme}'); localStorage.setItem('spendr-style', '${look.style}')${process.env.ACCENT ? `; localStorage.setItem('accentColor', '#${process.env.ACCENT}')` : ''}`,
      )
    }
    const path = s.path.replace(/\{(\w+)(?::([^}]+))?\}/g, (_, t, n = '') => encodeURIComponent(NAMES[t][n]))
    S.consoleLog.length = 0
    // On the computer a form is a panel over its own page, which only a load
    // of its address puts under it.
    if (
      on === 'web' &&
      /\/(new|edit|statements|expense|inflow|transfer|settings)$|^\/wishlist\/\d/.test(path) &&
      path !== '/settings'
    )
      fresh = true
    // Within one look the app is walked, not loaded again: a load is three
    // seconds and there are hundreds. A page something was opened on is left
    // behind whole.
    if (fresh) await S.goto(APP + path, 250).catch(() => S.goto(APP + path, 250))
    else {
      await S.evaluate(
        `(() => { history.pushState({ idx: (history.state?.idx ?? 0) + 1 }, '', ${JSON.stringify(path)}); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); scrollTo(0, 0) })()`,
      )
      await sleep(150)
    }
    // Ask Spendr opens beside the page on a computer, and stays: the next page is loaded without it.
    fresh = !!s.press || /recap|wrapped|onboarding|login|^\/ask/.test(path)
    if (on === 'web') await S.evaluate(`localStorage.removeItem('spendr-ask-open')`)
    const drawn = await settled()
    if (!drawn) {
      S.check(`${name}: opens within a minute`, false)
      fresh = true
      continue
    }
    await sleep(500)
    // …and past its own waiting: the ring, and the grey shapes of a list to come.
    await S.until(
      `![...document.querySelectorAll('.animate-pulse, .d-skel, .skeleton, [role="status"] .spin, .spin, .animate-spin')].some(e => e.getClientRects().length)`,
      20000,
    )
    await sleep(400)
    if (s.press) await S.until(`document.querySelectorAll('#root button').length > 6`, 6000)
    for (const what of s.press ?? []) {
      const find = `[...document.querySelectorAll('button')].filter(b => b.getClientRects().length && (b.textContent.trim() === ${JSON.stringify(what)} || (b.getAttribute('aria-label') ?? '').startsWith(${JSON.stringify(what)}))).pop()`
      await S.until(`!!${find}`, 6000)
      const hit = await S.evaluate(`(() => { const b = ${find}; b?.click(); return !!b })()`)
      if (!hit) S.check(`${name}: "${what}" is there to press`, false)
      await sleep(700)
    }
    if (s.scroll) {
      await S.evaluate(`(document.getElementById('app-main') ?? document.scrollingElement).scrollTo(0, ${s.scroll})`)
      await sleep(300)
    }
    // The amounts count up and the charts draw in: the picture is of the page settled.
    await S.evaluate(
      `Promise.race([Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 1500))])`,
    )
    await sleep(250)
    // On a busy machine a page can still be fetched after all that: look again.
    await settled()
    const at = await S.evaluate(`location.pathname`)
    const wide = await S.evaluate(`document.documentElement.scrollWidth - innerWidth`)
    const logged = S.consoleLog.filter(
      l => /^(error|exception)$/.test(l.type) && !/supabase|Failed to load resource/i.test(l.text),
    )
    if (wide > 0) S.check(`${name}: nothing past the right edge`, false, `${wide}px`)
    if (logged.length) S.check(`${name}: nothing logged as an error`, false, logged[0].text.slice(0, 160))
    if (
      at !== decodeURI(path.split('?')[0]) &&
      !/recap|wrapped|^\/notes\/\d+$/.test(at) &&
      !(on === 'web' && (s.slug === 'ask' || s.slug === 'tidy'))
    )
      S.check(`${name}: stays on its page`, false, at)
    const { width, height, scale } = SIZE[on]
    const { data } = await S.send('Page.captureScreenshot', {
      format: 'webp',
      quality: on === 'phone' ? 70 : 60,
      clip: { x: 0, y: 0, width, height, scale },
    })
    writeFileSync(join(OUT, `${name}.webp`), Buffer.from(data, 'base64'))
    if (process.env.STEPS) console.log(name)
  }
  S.check(`${shots.length} pictures taken`, shots.length > 0)
} finally {
  await S.close()
}
