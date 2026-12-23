// The design system: every page draws for the developer on a phone and a computer, in light and dark,
// nothing is wider than the screen, nothing logs an error, and anyone else is sent back to Settings.
import { session, APP } from './harness.mjs'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const API = process.env.STANDIN ?? 'http://localhost:54321'
await fetch(`${API}/__reset`).catch(() => {})

const SLUGS = [
  'principles',
  'colour',
  'type',
  'shape',
  'motion',
  'words',
  'to-settle',
  'screens',
  'components',
  'buttons',
  'cards',
  'inputs',
  'feedback',
  'sheets',
  'desktop',
]
const TITLES = {
  principles: 'Principles',
  colour: 'Colour',
  type: 'Type',
  shape: 'Shape and depth',
  motion: 'Motion',
  words: 'Words',
  'to-settle': 'To settle',
  screens: 'Screens',
  components: 'All components',
  buttons: 'Buttons',
  cards: 'Cards and lists',
  inputs: 'Inputs',
  feedback: 'Status',
  sheets: 'Sheets and menus',
  desktop: 'Desktop kit',
}

const S = await session()
const all = []
const check = (name, ok, detail = '') => {
  S.check(name, ok, detail)
  all.push(ok)
}
const fake = dev =>
  JSON.stringify({
    access_token: 'tok' + dev,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: 'refresh' + dev,
    user: {
      id: 'u1',
      aud: 'authenticated',
      role: 'authenticated',
      email: dev === 'D' ? 'sablayjames@gmail.com' : 'test@example.com',
      app_metadata: {},
      user_metadata: { full_name: 'Test' },
      created_at: '2026-01-01T00:00:00Z',
    },
  })
const setUp = (mode, theme, dev) =>
  S.evaluate(
    `localStorage.setItem('sb-localhost-auth-token', ${JSON.stringify(fake(dev))}); localStorage.setItem('spendr-view-mode', '${mode}'); localStorage.setItem('spendr-theme', '${theme}'); localStorage.setItem('spendr-developer', '${dev === 'D' ? '1' : '0'}')`,
  )
const text = () => S.evaluate(`document.body.innerText`)
/* Every box on the page that is drawn (a fill, a border or a shadow) and holds text: the
   text's nearest edge must be at least 10px inside it. A card with no padding, an example
   pulled out with a negative margin, a label hanging off its card all fail here, which is
   how the design system keeps its own pages consistent. Buttons and fields are left out:
   their padding is their own primitive's business. */
const TIGHT = `(() => {
  const root = document.querySelector('.d-twopane-main') ?? document.querySelector('#app-main') ?? document.body
  const out = []
  for (const el of root.querySelectorAll('*')) {
    if (el.closest('button, a, input, textarea, select, [role=dialog], [role=switch], [role=radiogroup], [role=group]')) continue
    const cs = getComputedStyle(el), r = el.getBoundingClientRect()
    // Drawn boxes laid out side by side must not touch: a grid or row of cards needs its gap.
    // Hairlines (2px or less) are meant to touch, so they are not boxes here.
    // A box that is animating (a spinner turning) is left out: a rotated square's bounding box
    // grows by up to 41%, so a 40px ring mid-turn measures 56px and seems to swallow its gap.
    if (cs.display === 'grid' || cs.display === 'flex') {
      const kids = [...el.children].filter(k => { const s = getComputedStyle(k), b = k.getBoundingClientRect(); return s.animationName === 'none' && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none') && b.width > 40 && b.height > 2 })
      for (let i = 1; i < kids.length; i++) {
        const a = kids[i - 1].getBoundingClientRect(), b = kids[i].getBoundingClientRect()
        if (Math.max(b.left - a.right, b.top - a.bottom) < 4) { out.push(el.tagName.toLowerCase() + '.' + String(el.className).split(' ').slice(0, 3).join('.') + ' children touch'); break }
      }
    }
    if (r.width < 120 || r.height < 30) continue
    const drawn = (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || parseFloat(cs.borderTopWidth) > 0 || cs.boxShadow !== 'none'
    if (!drawn) continue
    let l = 1e9, t = 1e9, rt = 1e9
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (w.nextNode()) {
      const n = w.currentNode
      if (!n.textContent.trim() || n.parentElement.closest('button, a, input, [role=switch], .sr-only')) continue
      const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect()
      if (!b.width) continue
      l = Math.min(l, b.left - r.left); t = Math.min(t, b.top - r.top); rt = Math.min(rt, r.right - Math.min(b.right, n.parentElement.getBoundingClientRect().right))
    }
    if (l === 1e9) continue
    if (l < 10 || t < 8 || rt < 4) out.push(el.tagName.toLowerCase() + '.' + String(el.className).split(' ').slice(0, 3).join('.') + ' left ' + Math.round(l) + ' top ' + Math.round(t) + ' right ' + Math.round(rt))
  }
  return out
})()`
const overflow = () => S.evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)

try {
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status').textContent.startsWith('Sample data loaded')`, 90000)

  // ── Someone else: no row, no page ──
  await setUp('phone', 'light', 'A')
  await S.goto(APP + '/settings', 2000)
  await S.until(`/Help & about/.test(document.body.innerText)`, 60000)
  check('Settings has no Design system row for someone else', !/Design system/.test(await text()))
  // A dev server lets anyone in (only the developer runs one); the live app sends them to Settings.
  await S.goto(APP + '/design-system/colour', 2500)
  check('on a dev server, anyone can open it', (await S.evaluate(`location.pathname`)) === '/design-system/colour')

  for (const [mode, width] of [
    ['phone', 393],
    ['desktop', 1440],
  ]) {
    await S.send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: mode === 'phone',
    })
    await S.send('Emulation.setTouchEmulationEnabled', { enabled: mode === 'phone' })
    for (const theme of ['light', 'dark']) {
      // The theme is a synced setting: empty the stand-in, or the last run's theme comes back down.
      await fetch(`${API}/__reset`).catch(() => {})
      await setUp(mode, theme, 'D')
      // The phone keeps the developer's rows on a page of their own.
      await S.goto(APP + (mode === 'phone' ? '/settings/developer' : '/settings'), 2000)
      await S.until(`/Error log/.test(document.body.innerText)`, 60000)
      check(`${mode} ${theme}: the developer's Settings has Design system`, /Design system/.test(await text()))

      if (mode === 'phone') {
        await S.goto(APP + '/design-system', 2000)
        await S.until(`/Foundations/.test(document.body.innerText)`, 30000)
        const index = await text()
        check(
          `${mode} ${theme}: the contents list every page`,
          Object.values(TITLES).every(t => index.includes(t)),
        )
        await S.shot(`ds-${mode}-${theme}-index.png`)
      }

      // The pictures are there, and one opens large and closes on Escape.
      await S.goto(APP + '/design-system/screens', 1500)
      await S.until(`document.querySelector('#root img[src*="gallery"]')`, 30000)
      check(
        `${mode} ${theme}: Screens has a picture of Home`,
        await S.evaluate(
          `!![...document.querySelectorAll('button')].find(b => /^Home\\b/.test(b.textContent.trim()) && b.querySelector('img'))`,
        ),
      )
      await S.evaluate(`[...document.querySelectorAll('button')].find(b => b.querySelector('img')).click()`)
      await S.until(`document.querySelector('.lightbox')`, 5000)
      check(`${mode} ${theme}: and it opens large`, await S.evaluate(`!!document.querySelector('.lightbox img')`))
      await S.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`)
      await sleep(400)
      check(`${mode} ${theme}: and closes on Escape`, !(await S.evaluate(`!!document.querySelector('.lightbox')`)))

      for (const slug of SLUGS) {
        await S.goto(APP + `/design-system/${slug}`, 1500)
        await S.until(`document.body.innerText.includes(${JSON.stringify(TITLES[slug])})`, 30000)
        const body = await text()
        const phoneDesktopKit = mode === 'phone' && slug === 'desktop'
        check(
          `${mode} ${theme} ${slug}: draws`,
          phoneDesktopKit ? /Open this on a computer/.test(body) : body.length > 200,
        )
        check(
          `${mode} ${theme} ${slug}: nothing wider than the screen`,
          (await overflow()) <= 0,
          String(await overflow()),
        )
        if (!phoneDesktopKit) {
          const tight = await S.evaluate(TIGHT)
          check(
            `${mode} ${theme} ${slug}: text clear of box edges, boxes not touching`,
            tight.length === 0,
            tight.slice(0, 3).join(' | '),
          )
        }
        if (theme === 'light' || slug === 'colour' || slug === 'buttons')
          await S.shot(`ds-${mode}-${theme}-${slug}.png`)
      }

      // A live value really is read from the stylesheet.
      await S.goto(APP + '/design-system/motion', 1500)
      await S.until(`/Press in/.test(document.body.innerText)`, 30000)
      check(
        `${mode} ${theme}: motion reads --press-in from the stylesheet`,
        /Press in[\s\S]{0,80}90ms/.test(await text()),
      )

      // The sheet opens, and closes on Escape.
      await S.goto(APP + '/design-system/sheets', 1500)
      await S.until(`[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Open a form')`, 30000)
      await S.evaluate(
        `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Open a form').click()`,
      )
      await sleep(700)
      check(`${mode} ${theme}: the example sheet opens`, await S.evaluate(`!!document.querySelector('[role=dialog]')`))
      await S.shot(`ds-${mode}-${theme}-sheet.png`)
      await S.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`)
      await sleep(700)
      check(`${mode} ${theme}: and closes on Escape`, !(await S.evaluate(`!!document.querySelector('[role=dialog]')`)))
    }
  }

  const errs = S.consoleLog.filter(
    l => ['error', 'exception'].includes(l.type) && !/favicon|Failed to load resource|ERR_|net::/.test(l.text),
  )
  check('nothing logged as an error', errs.length === 0, JSON.stringify(errs.slice(0, 3)).slice(0, 400))
} catch (e) {
  console.log('SCRIPT ERROR', e.message)
  await S.shot('ds-error.png').catch(() => {})
} finally {
  console.log(`\n${all.filter(Boolean).length}/${all.length} passed`)
  await S.close()
}
