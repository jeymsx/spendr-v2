// What a first visit downloads, and that a signed-in launch still restores its
// session. supabase-js and dnd-kit stay off a signed-out visit (onboarding,
// sign-in); a device holding a session loads the client at once and syncs.
// Also: the links whose names an audit checks against their visible words.
import { session, sleep, APP } from './harness.mjs'

const fake = JSON.stringify({
  access_token: 'tokA',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'refreshA',
  user: {
    id: 'u1',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'test@example.com',
    app_metadata: {},
    user_metadata: { full_name: 'Test User' },
    created_at: '2026-01-01T00:00:00Z',
  },
})

/* The words a link shows, read the way the audit (axe's label-content-name-
   mismatch) reads them: every visible text node, joined as written, then cut
   into words. The name must hold them, in order, side by side. */
const nameHoldsText = selector => `(() => {
  const words = s => s.normalize('NFKD').replace(/\\([^()]*\\)/g, '').replace(/[^\\p{L}\\p{N}]+/gu, ' ').trim().toLowerCase().split(/\\s+/).filter(Boolean)
  const out = []
  for (const el of document.querySelectorAll(${JSON.stringify(selector)})) {
    if (!el.getAttribute('aria-label') || !el.getClientRects().length) continue
    const walk = n => n.nodeType === 3 ? (n.parentElement.getClientRects().length ? n.nodeValue : '') : [...n.childNodes].map(walk).join('')
    const shown = words(walk(el)), name = words(el.getAttribute('aria-label'))
    const ok = !shown.length || name.some((_, i) => shown.every((w, j) => name[i + j] === w))
    out.push({ ok, shown: shown.join(' '), name: name.join(' ') })
  }
  return out
})()`

// Every request the page made, from the browser's own log (the page's resource timing buffer fills at 250).
const loaded = s => s.network.map(r => r.url)

// Signed out, first visit.
{
  const s = await session()
  await s.goto(APP + '/', 6000)
  await s.until(`location.pathname === '/onboarding'`, 15000)
  await sleep(1500)
  const urls = loaded(s)
  s.check('a first visit lands on onboarding', (await s.evaluate('location.pathname')) === '/onboarding')
  s.check(
    'it downloads no supabase-js',
    !urls.some(u => /supabase-js|supabaseClient|vendor-supabase/.test(u)),
    urls.filter(u => /supabase/.test(u)).join(' '),
  )
  s.check('nor dnd-kit', !urls.some(u => /dnd-kit|vendor-dnd/.test(u)), urls.filter(u => /dnd/.test(u)).join(' '))
  await s.goto(APP + '/login', 4000)
  const urls2 = loaded(s)
  s.check(
    'the sign-in screen does not either, until somebody signs in',
    !urls2.some(u => /supabase-js|supabaseClient|vendor-supabase/.test(u)),
  )
  s.check(
    'its mark is the small icon',
    await s.evaluate(`!!document.querySelector('img[alt="Spendr"][src="/icons/icon-160.png"]')`),
  )
  await s.close()
}

// Signed in: the session is restored, the app syncs, and the names hold their words.
for (const mode of ['phone', 'web']) {
  const s = await session()
  await s.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await s.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 90000)
  await s.evaluate(
    `localStorage.setItem('sb-localhost-auth-token', ${JSON.stringify(fake)}); localStorage.setItem('spendr-view-mode', '${mode}'); localStorage.setItem('spendr-theme', 'light')`,
  )
  if (mode === 'web')
    await s.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    })
  await s.goto(APP + '/', 5000)
  const asked = await s.until(
    `[...document.querySelectorAll('button')].some(b => /Move them to my account|Keep both/.test(b.textContent))`,
    10000,
  )
  /* The phone comes first, to an empty cloud: with nothing there to overwrite
     it is not asked. Its data is up there by the time the computer signs in. */
  const signedIn = asked || (mode === 'phone' && (await s.evaluate(`/Pull to sync/.test(document.body.innerText)`)))
  s.check(`${mode}: the stored session is restored`, !!signedIn)
  s.check(
    `${mode}: and the client was loaded for it`,
    loaded(s).some(u => /supabase-js|supabaseClient|vendor-supabase/.test(u)),
  )
  if (asked) {
    await s.evaluate(`[...document.querySelectorAll('button')].find(b => /Keep both/.test(b.textContent))?.click()`)
    await sleep(5000)
    await s.evaluate(`[...document.querySelectorAll('button')].find(b => /Back to Home/.test(b.textContent))?.click()`)
    await sleep(1500)
  }
  await s.evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Got it')?.click()`)
  await sleep(1500)
  const sel =
    mode === 'phone'
      ? '[aria-label="Shortcuts"] a, a[href="/budget"]'
      : '.d-search-trigger, a.d-card-all, a.d-wrapped-tile'
  let names = await s.evaluate(nameHoldsText(sel))
  if (mode === 'web') {
    await s.goto(APP + '/insights', 4000)
    names = names.concat(await s.evaluate(nameHoldsText('a.d-wrapped-tile')))
  }
  s.check(`${mode}: links checked`, names.length > 0, String(names.length))
  for (const n of names) s.check(`${mode}: "${n.shown}" is in its name`, n.ok, n.name)
  await s.shot(`first-visit-weight-${mode}.png`)
  await s.close()
}
process.exit()
