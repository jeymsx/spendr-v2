// Reduce motion, asked for both ways: the phone's own setting
// (prefers-reduced-motion, emulated) and Spendr's switch in Preferences
// (html.reduce-motion). A sheet opens without sliding up, and the monthly
// Wrapped's stagger and stamps stay where they land. A run with neither is
// the control: it has to see the slide and the stagger, or the measuring is
// broken rather than the motion gone.
import { session, APP } from './harness.mjs'
import { seedIdb } from './seed.mjs'

const MODES = (process.env.MODES ?? 'none,phone,switch').split(',')

/* Every frame for `ms`, the transform and filter of everything in the story. The
   progress bars in the header are the story's clock, not decoration, so they
   are left out. Something that moves passes through in-between values; a
   piece that lands in one frame (reduced motion's version of a rise, or of
   a sticker leaving) shows two at most. Returns the elements that showed
   three or more. */
const sampleStory = (ms, before = '') => `(async () => {
  const story = () => document.querySelector('[role=dialog][aria-modal=true]')
  for (let i = 0; i < 100 && !story(); i++) await new Promise(r => setTimeout(r, 100))
  if (!story()) return null
  ${before}
  const seen = new Map()
  const end = performance.now() + ${ms}
  let frames = 0
  while (performance.now() < end) {
    await new Promise(r => requestAnimationFrame(r))
    frames++
    const root = story()
    if (!root) break
    for (const el of root.querySelectorAll('*')) {
      if (el.closest('header')) continue
      if (!seen.has(el)) seen.set(el, new Set())
      // 'none' and a zero translate are the same place. A blur is movement too.
      const cs = getComputedStyle(el)
      const t = cs.transform === 'none' ? 'matrix(1, 0, 0, 1, 0, 0)' : cs.transform
      const f = cs.filter === 'none' ? 'blur(0px)' : cs.filter
      seen.get(el).add(t + ' ' + f)
    }
  }
  const moved = [...seen].filter(([, v]) => v.size >= 3).map(([el]) => String(el.className?.baseVal ?? el.className).slice(0, 60))
  return { frames, moved: moved.length, some: moved.slice(0, 4) }
})()`

for (const mode of MODES) {
  const s = await session()
  const ev = x => s.evaluate(x)
  try {
    if (mode === 'phone') {
      await s.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    }
    await s.send('Page.navigate', { url: APP + '/' })
    await s.until(`document.querySelector('#root')?.children.length`, 60000)
    const version = await ev(
      `(async () => (await import('/src/features/settings/lib/release.ts')).APP_VERSION)()`,
    ).catch(() => '0.0.0')
    await ev(seedIdb({ version }))
    await ev(
      `localStorage.setItem('spendr-view-mode', 'mobile'); localStorage.setItem('spendr-reduce-motion', '${mode === 'switch' ? '1' : '0'}')`,
    )
    // A second goal, so Goals has an order to change (the sheet this opens).
    await ev(`(async () => {
      const db = (await import('/src/db/db.ts')).default
      await db.goals.add({ name: 'Laptop', icon: '', target: 12000, accounts: ['Maya Savings'], priority: 1, syncId: crypto.randomUUID(), updatedAt: new Date().toISOString() })
    })()`)
    const media = await ev(`matchMedia('(prefers-reduced-motion: reduce)').matches`)
    s.check(`${mode}: the phone's setting reads ${mode === 'phone'}`, media === (mode === 'phone'))

    // ── A sheet: it may fade, it may not rise ──
    await s.send('Page.navigate', { url: APP + '/goals' })
    await s.until(`document.querySelector('[aria-label="Change funding order"]')`, 60000)
    // A badge earned on the first load celebrates over the page; see it off.
    const backToHome = `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Back to Home')`
    for (let i = 0; i < 8 && (await s.until(backToHome, 2500)); i++) {
      await ev(`${backToHome}.click()`)
      await s.sleep(1200)
    }
    await s.send('Page.navigate', { url: APP + '/goals' })
    await s.until(`document.querySelector('[aria-label="Change funding order"]')`, 60000)
    await s.sleep(1200)
    s.check(
      `${mode}: the switch's mark on <html> is ${mode === 'switch'}`,
      (await ev(`document.documentElement.classList.contains('reduce-motion')`)) === (mode === 'switch'),
    )
    /* A tenth of the speed, so the frames a headless tab skips still land
       inside the rise. The top and the opacity are read every frame from the
       tap on. The panel's first frame can sit somewhere else while it cannot
       be seen (its starting style: transparent before the fade, or below the
       screen before the switch's instant transition), so only frames where
       it can be seen count. */
    await s.send('Animation.enable')
    await s.send('Animation.setPlaybackRate', { playbackRate: 0.1 })
    const frames = await ev(`(async () => {
      document.querySelector('[aria-label="Change funding order"]').click()
      const frames = []
      const end = performance.now() + 1500
      while (performance.now() < end) {
        await new Promise(r => requestAnimationFrame(r))
        const p = document.querySelector('.sheet-panel')
        if (p) frames.push({ top: Math.round(p.getBoundingClientRect().top), op: Number(getComputedStyle(p).opacity), below: p.getBoundingClientRect().top >= innerHeight })
      }
      return frames
    })()`)
    await s.send('Animation.setPlaybackRate', { playbackRate: 1 })
    await s.sleep(800)
    const rest = await ev(
      `(() => { const p = document.querySelector('.sheet-panel'); return p ? Math.round(p.getBoundingClientRect().top) : null })()`,
    )
    const seen = frames.filter(f => f.op > 0.05 && !f.below)
    const away = seen.filter(f => rest === null || Math.abs(f.top - rest) > 1)
    const places = [...new Set(seen.map(f => f.top))]
    const detail = JSON.stringify({ rest, frames: frames.length, seen: seen.length, places: places.slice(0, 8) })
    if (mode === 'none') {
      s.check(`${mode}: the sheet rises (control)`, rest !== null && places.length >= 3 && away.length > 0, detail)
    } else {
      s.check(
        `${mode}: the sheet opens where it rests, no rise`,
        rest !== null && seen.length > 0 && away.length === 0,
        detail,
      )
    }
    await s.shot(`reduced-motion-sheet-${mode}.png`)
    await ev(`document.querySelector('.sheet-overlay')?.click()`)
    await s.sleep(800)

    // ── The monthly Wrapped: its first slide, then the next one ──
    await s.send('Page.navigate', { url: APP + '/recap' })
    await s.until(`location.pathname === '/recap' && document.readyState === 'complete'`, 60000)
    const first = await ev(sampleStory(1600))
    const next = await ev(
      sampleStory(
        1600,
        `document.querySelector('[aria-label="Pause Wrapped"]')?.click()
         await new Promise(r => setTimeout(r, 300))
         document.querySelector('button[aria-label="Next slide"]')?.click()`,
      ),
    )
    const d = JSON.stringify({ first, next })
    if (mode === 'none') {
      s.check(`${mode}: Wrapped's slides move in (control)`, !!first && !!next && first.moved + next.moved > 0, d)
    } else {
      s.check(
        `${mode}: Wrapped's slides arrive without moving`,
        // The first slide is caught wherever loading left it; the next one is the full arrival.
        !!first && !!next && next.frames > 5 && first.moved === 0 && next.moved === 0,
        d,
      )
    }
    await s.shot(`reduced-motion-wrapped-${mode}.png`)

    const errors = s.consoleLog
      .filter(l => l.type === 'error' || l.type === 'exception')
      .filter(l => !/Failed to load resource|ERR_CONNECTION|websocket|realtime/i.test(l.text))
    s.check(`${mode}: no console errors`, errors.length === 0, JSON.stringify(errors.slice(0, 3)))
  } catch (e) {
    s.check(`${mode}: script ran`, false, e.message)
    await s.shot(`reduced-motion-error-${mode}.png`).catch(() => {})
  } finally {
    await s.close()
  }
}
process.exit()
