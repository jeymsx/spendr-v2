// The yearly Wrapped's music: a tap starts it, chapters crossfade with no quiet gap, fast Next and
// Back settle on the slide's own track, a pause hushes it, a quick tap does not, and the switch works.
import { session, APP } from './harness.mjs'
const S = await session()
const sleep = ms => new Promise(r => setTimeout(r, ms))
const live = `document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? ''`
const key = k => S.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}' }))`)
const peek = () => S.evaluate(`window.__spendrYearMusic?.peek() ?? null`)
const tap = async (x, y) => {
  await S.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
  await S.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
}
/* Fades run on the audio clock, not the page's. Headless Chrome can take two seconds or more to
   start its audio output, with the context saying "running" while its clock stands still, and
   under load that clock can run slower than the wall's. So the check waits on the music's own
   state, with a generous deadline, instead of sleeping a fixed time and hoping the fade is done. */
const settle = async (pass, ms) => {
  const end = Date.now() + ms
  let p = await peek()
  while (!pass(p) && Date.now() < end) {
    await sleep(100)
    p = await peek()
  }
  return p
}
const ok = []
const check = (name, pass, detail = '') => {
  ok.push(pass)
  console.log(pass ? 'PASS' : 'FAIL', name, detail)
}
await S.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 1, mobile: true })
// December 28, when the story is out and its row is on Insights.
await S.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => { const R = Date, off = new R(${new Date().getFullYear()}, 11, 28, 10).getTime() - R.now();
    class D extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off) } static now() { return R.now() + off } }
    window.Date = D })()`,
})
await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html?months=12' })
await S.until(`(document.getElementById('status')?.textContent ?? '').startsWith('Sample data loaded')`, 120000)
await S.evaluate(
  `localStorage.setItem('spendr-view-mode','phone'); localStorage.setItem('spendr-year-wrapped-hint','1'); localStorage.removeItem('spendr-year-wrapped-sound')`,
)
// In the way a person does: the row at the foot of Insights, with a real tap and no other.
await S.goto(APP + '/insights', 3000)
const row = await S.until(
  `(() => { const el = document.querySelector('a[href^="/wrapped/"]'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`,
  20000,
)
await sleep(400)
const at = await S.evaluate(
  `(() => { const r = document.querySelector('a[href^="/wrapped/"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`,
)
check('the row is there', !!row)
await tap(at.x, at.y)
await S.until(`/Slide 1 of/.test(${live})`, 60000)
const firstPlays = p =>
  p?.want === 'blue' && p.tracks.blue && !p.tracks.blue.paused && p.tracks.blue.at > 0.5 && p.master > 0.5
// Played half a second in and fully up: by then the audio clock is running, and the crossfade
// below starts from a track at full, as it does for a person.
let p = await settle(p => firstPlays(p) && p.tracks.blue.gain > 0.95, 20000)
check('the music plays from the first slide, with no tap but the one that opened it', firstPlays(p), JSON.stringify(p))
check(
  'the other tracks, woken by that tap, wait paused',
  ['coral', 'lime', 'lilac'].every(n => !p.tracks[n] || p.tracks[n].paused),
  JSON.stringify(p.tracks),
)

// Into the money chapter: sample the crossfade.
await key('ArrowRight')
const samples = []
// Until the old track is out and the new one is up, however long the audio clock takes.
for (let i = 0; i < 60; i++) {
  const s = await peek()
  samples.push(s)
  if ((s.tracks.blue?.gain ?? 0) === 0 && (s.tracks.coral?.gain ?? 0) >= 0.99) break
  await sleep(150)
}
const both = samples.some(s => s.tracks.blue?.gain > 0.2 && s.tracks.coral?.gain > 0.2)
const minSum = Math.min(...samples.map(s => (s.tracks.blue?.gain ?? 0) + (s.tracks.coral?.gain ?? 0)))
console.log(samples.map(s => `${s.tracks.blue?.gain}/${s.tracks.coral?.gain}`).join(' '))
check('the two tracks overlap as the chapter changes', both)
check('no quiet gap in the crossfade', minSum > 0.6, String(minSum))
const oldPaused = p => p.tracks.blue.paused && p.tracks.blue.at > 1 && !p.tracks.coral.paused
p = await settle(oldPaused, 5000)
check('the old track pauses once faded, keeping its place', oldPaused(p), JSON.stringify(p.tracks))

// Hammer Next and Back across chapters.
for (let i = 0; i < 24; i++) {
  await key(i % 3 === 2 ? 'ArrowLeft' : 'ArrowRight')
  await sleep(40)
}
for (let i = 0; i < 10; i++) {
  await key('ArrowLeft')
  await sleep(30)
}
const settled = p => {
  const playing = Object.entries(p.tracks).filter(([, t]) => !t.paused)
  return playing.length === 1 && playing[0][0] === p.want && playing[0][1].gain > 0.95 && p.master > 0.5
}
p = await settle(settled, 10000)
check("after fast Next and Back, only the slide's own track plays, at full", settled(p), JSON.stringify(p))

// Pausing hushes; playing brings it back.
await S.evaluate(
  `[...document.querySelectorAll('button')].find(b => /^Pause /.test(b.getAttribute('aria-label') ?? ''))?.click()`,
)
const hushed = p => p.master < 0.05 && Object.values(p.tracks).every(t => t.paused)
p = await settle(hushed, 4000)
check('pausing the story hushes and pauses the music', hushed(p), JSON.stringify(p))
await S.evaluate(
  `[...document.querySelectorAll('button')].find(b => /^Play /.test(b.getAttribute('aria-label') ?? ''))?.click()`,
)
const back = p => p.master > 0.5 && !p.tracks[p.want].paused
p = await settle(back, 5000)
check('playing again brings it back', back(p), JSON.stringify(p))

// A quick tap is not a hold.
await tap(30, 500)
await sleep(120)
p = await peek()
check('a quick tap does not hush the music', p.master > 0.5, JSON.stringify(p))

// The switch.
await S.evaluate(`document.querySelector('button[aria-label="Turn the music off"]').click()`)
p = await settle(p => p.master < 0.05, 4000)
const saved = await S.evaluate(`localStorage.getItem('spendr-year-wrapped-sound')`)
check('the switch turns the music off, and is remembered', p.master < 0.05 && saved === 'off', JSON.stringify(p))
await S.evaluate(`document.querySelector('button[aria-label="Turn the music on"]').click()`)
p = await settle(p => p.master > 0.5, 5000)
check('and back on', p.master > 0.5, JSON.stringify(p))

const errs = S.consoleLog.filter(
  l => ['error', 'exception'].includes(l.type) && !/favicon|Failed to load resource|ERR_|net::/.test(l.text),
)
check('nothing logged as an error', errs.length === 0, JSON.stringify(errs.slice(0, 3)).slice(0, 400))
console.log(`${ok.filter(Boolean).length}/${ok.length}`)
await S.close()
