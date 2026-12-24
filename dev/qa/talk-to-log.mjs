// Hold the + and say it. A pretend microphone is really recorded, decoded and
// sent; the words it is heard as come from the stand-in (standin/ai.mjs).
//
// Every way in (holding, the microphone beside the box, on the phone and on the
// computer) and every way out: letting go early, sliding away, Cancel, closing,
// leaving the app, running out of time, a refused or missing microphone, no
// signal, the day's limit, silence. After each, that the microphone is off, and
// that nothing was sent that should not have been.
//
// Signed in, so it needs the stand-in ('sb-localhost-auth-token'). It takes
// about four minutes: one recording runs its whole thirty seconds.
import { fakeMic, micPermission } from './fake-mic.mjs'
import { sleep, APP } from './harness.mjs'
import { LOOKS, seeded, wear, inDb, ai } from './seeded.mjs'

/** Keeps every microphone track the page opens, to see that each is let go. */
const WATCH = `(() => {
  window.__tracks = []
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = async c => { const st = await real(c); window.__tracks.push(...st.getTracks()); return st }
})()`

/** @param {any} s */
function kit(s) {
  const { until, evaluate } = s
  const Q = `document.querySelector('[aria-label="Quick log"][role=dialog]')`
  const TOP = `[...document.querySelectorAll('[role=dialog]')].filter(d => d.getClientRects().length && d.getAttribute('aria-hidden') !== 'true').at(-1)`
  const status = () => evaluate(`${Q}?.querySelector('[role=status]')?.innerText ?? null`)
  const says = (/** @type {string} */ words, ms = 6000) =>
    until(`${Q}?.querySelector('[role=status]')?.innerText.startsWith(${JSON.stringify(words)})`, ms)
  const alert = (/** @type {RegExp} */ re, ms = 6000) =>
    until(`${re}.test(${Q}?.querySelector('[role=alert]')?.innerText ?? '')`, ms)
  const has = (/** @type {RegExp} */ re, ms = 6000) =>
    until(`${re}.test(${TOP}?.innerText.replace(/\\s+/g, ' ') ?? '')`, ms)
  const tap = (/** @type {RegExp} */ re) =>
    evaluate(`(() => {
      const b = [...${TOP}.querySelectorAll('button')].find(b => b.getClientRects().length && b.getAttribute('aria-hidden') !== 'true' && ${re}.test((b.getAttribute('aria-label') ?? '') + ' ' + b.innerText.replace(/\\s+/g, ' ')))
      b?.click()
      return !!b
    })()`)
  /** @type {{x: number, y: number} | null} */
  let at = null
  const touch = (/** @type {string} */ type, /** @type {any[]} */ points) =>
    s.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  return {
    status,
    says,
    alert,
    has,
    tap,
    down: async () => {
      at = await evaluate(
        `(() => { const r = document.querySelector('[aria-label^="Add transaction. Hold"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`,
      )
      await touch('touchStart', [at])
    },
    slide: async (/** @type {number} */ dy) => {
      for (let i = 1; i <= 4; i++) await touch('touchMove', [{ x: at?.x, y: (at?.y ?? 0) - (dy * i) / 4 }])
    },
    up: () => touch('touchEnd', []),
    typing: () =>
      until(
        `document.activeElement?.tagName === 'INPUT' && document.activeElement.getAttribute('aria-label') === 'Quick log'`,
        3000,
      ),
    micOff: () => until(`window.__tracks.length && window.__tracks.every(t => t.readyState === 'ended')`, 2000),
    micOn: () => evaluate(`window.__tracks.filter(t => t.readyState === 'live').length`),
    opened: () => evaluate(`window.__tracks.length`),
    shut: async () => {
      await s.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: 'Escape',
        code: 'Escape',
        windowsVirtualKeyCode: 27,
      })
      await until(`!${Q}`, 3000)
      await sleep(400)
    },
    home: async () => {
      await s.goto(APP + '/', 1800)
      // A key pressed before the page is drawn has nothing listening for it.
      await until(`document.querySelector('nav') && document.body.innerText.trim()`, 15000)
      await evaluate(WATCH)
    },
    asked: async () => (await ai()).asked,
    smart: (/** @type {boolean | null} */ on) =>
      inDb(
        s,
        on === null
          ? `await db.meta.delete('smartLogging')`
          : `await db.meta.put({ key: 'smartLogging', value: ${on}, updatedAt: new Date().toISOString() })`,
      ),
  }
}

const s = await seeded({ look: LOOKS[1], extraArgs: fakeMic('talking') })
const { check, until, evaluate } = s
const k = kit(s)
await micPermission(s, APP, 'granted')

// ── Off until it is turned on ──
await k.smart(null)
await k.home()
await k.down()
check('held, it says to keep holding', await k.says('What do you want to log?. Keep holding to talk'))
check('held on, it asks before it listens', await k.has(/Turn on smart reading\?/))
check('and says what leaves the phone', await k.has(/a recording of up to 30 seconds, go to Cloudflare/))
check('the microphone has not been touched', (await k.opened()) === 0)
await k.up()
await sleep(500)
check('letting go leaves the question up', await k.has(/Turn on smart reading\?/))
await k.tap(/Not now/)
check('Not now: straight to typing', await k.typing())
await s.shot('talk-not-now.png')
await k.shut()
await k.down()
await sleep(1500)
check('after Not now a long hold only opens the box', (await k.status()) === '' && !(await k.has(/Turn on smart/, 300)))
await k.up()
await k.tap(/Say it instead/)
check('the microphone beside it still asks', await k.has(/Turn on smart reading\?/))
await k.tap(/Turn on/)
check('Turn on carries on, and listens', await k.says('I’m listening. Tap when you’re done'))
await sleep(500)
await s.shot('talk-by-tap.png')
await k.tap(/^ ?Cancel/)
check('Cancel goes back to typing', await k.typing())
check('with the microphone off', await k.micOff())
check('and nothing sent', (await k.asked()).length === 0)
await k.shut()

// ── Hold, talk, let go ──
const before = await inDb(
  s,
  `return { n: await db.transactions.count(), gcash: (await db.accounts.where('name').equals('GCash').first()).balance }`,
)
await k.down()
check('holding listens', await k.says('I’m listening. Let go when you’re done'))
await sleep(700)
const light = `[...document.querySelectorAll('[aria-label="Quick log"] .will-change-transform')].map(e => e.style.transform).join()`
const one = await evaluate(light)
await sleep(300)
check('the light moves with it', one !== (await evaluate(light)))
await k.up()
check('letting go turns the microphone off at once', await k.micOff())
check('it shows what it heard', await k.says('Got it. grab 250, kape 180, gcash'))
check(
  'then the two of them, to log',
  await k.has(
    /2 to log You said “grab 250, kape 180, gcash” Grab Transpo · GCash ₱250 Kape Food · GCash ₱180 Log both for ₱430/,
  ),
)
check('one recording was sent, and no words: the phone read them itself', (await k.asked()).length === 1)
check('nothing is saved yet', (await inDb(s, `return db.transactions.count()`)) === before.n)
await k.tap(/Log both/)
check('one tap logs both', await until(`/2 expenses logged/.test(document.body.innerText)`))
const after = await inDb(
  s,
  `return { n: await db.transactions.count(), gcash: (await db.accounts.where('name').equals('GCash').first()).balance }`,
)
check(
  'on GCash, today',
  after.n === before.n + 2 && after.gcash === before.gcash - 430,
  JSON.stringify({ before, after }),
)
check('and quick log has gone', await until(`!document.querySelector('[aria-label="Quick log"][role=dialog]')`))
await evaluate(`[...document.querySelectorAll('button')].find(b => b.innerText.trim() === 'Undo').click()`)
await until(`/Undone/.test(document.body.innerText)`)
check(
  'one Undo takes both back',
  (await inDb(
    s,
    `return (await db.transactions.count()) + '|' + (await db.accounts.where('name').equals('GCash').first()).balance`,
  )) === `${before.n}|${before.gcash}`,
)

// ── Changing one, and Escape ──
await ai({ heard: 'Nag-grab ako two fifty tapos kape one eighty, mercato 95 cash' })
await k.down()
await k.says('I’m listening')
await sleep(500)
await k.up()
check(
  'three in one sentence, in words and Taglish',
  await k.has(/3 to log.*₱250.*₱180.*₱95/),
  await evaluate(`document.body.innerText.slice(-400)`),
)
await until(
  `/Mercato Food/.test([...document.querySelectorAll('[role=dialog]')].at(-1)?.innerText.replace(/\\s+/g, ' '))`,
)
const words = (await k.asked()).flatMap((/** @type {any} */ a) =>
  a.body.messages ? JSON.parse(a.body.messages[1].content).lines.map((/** @type {any} */ l) => l.text) : [],
)
check(
  'only the words it could not place are sent to be read',
  words.length === 1 && /^mercato 95/i.test(words[0]),
  JSON.stringify(words),
)
await k.tap(/Kape/)
check('one of them on its own', await k.has(/2 of 3|3 of 3|1 of 3/))
await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
check('Escape goes back to the list, not out of quick log', await k.has(/3 to log/))
await k.shut()
check('closing it logs nothing', (await inDb(s, `return db.transactions.count()`)) === before.n)

// ── Ways out ──
const sentBefore = (await k.asked()).length
await k.down()
await sleep(600)
await k.up()
check('letting go before it listens is typing, as it always was', await k.typing())
await sleep(900)
check('and the microphone never comes on after', (await k.micOn()) === 0 && (await k.status()) === '')
await s.shot('talk-typing.png')
await k.shut()

await k.down()
await k.says('I’m listening')
await k.slide(160)
check('sliding away offers to cancel', await k.says('Let go to cancel'))
await sleep(300)
await s.shot('talk-away.png')
await k.slide(20)
check('sliding back carries on', await k.says('I’m listening'))
await k.slide(200)
await k.says('Let go to cancel')
await k.up()
check('let go there, it is thrown away', (await k.typing()) && (await k.micOff()))
await k.shut()

await k.down()
await k.says('I’m listening')
await evaluate(
  `(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState })()`,
)
check('a call, or another app: the microphone goes off', await k.micOff())
check('and it says so', await k.alert(/stopped when you left/))
await k.up()
await k.shut()

await k.down()
await k.says('I’m listening')
await k.shut()
check('closing quick log while it listens turns it off', await k.micOff())
await k.up()
check('none of those were sent', (await k.asked()).length === sentBefore)

// ── When it does not work ──
await ai({ heard: 'thank you very much' })
await k.down()
await k.says('I’m listening')
await sleep(500)
await k.up()
check(
  'words with nothing to log go in the box, to be put right',
  await until(`document.activeElement?.value === 'thank you very much'`),
)
await k.shut()

for (const [stop, re, name] of /** @type {Array<[string, RegExp, string]>} */ ([
  ['limit-you', /You’ve used today’s smart reading. It’s back after/, 'your limit for the day'],
  ['limit-all', /used up for today. It’s back after/, 'everybody’s limit for the day'],
  ['failed', /That didn’t work. Try again/, 'a failure'],
])) {
  await ai({ stop })
  await k.down()
  await k.says('I’m listening')
  await sleep(500)
  await k.up()
  check(`${name}: said plainly, and typing is there`, (await k.alert(re)) && (await k.typing()))
  if (stop === 'limit-all') await s.shot('talk-used-up.png')
  await k.shut()
}
await ai({ stop: null, heard: 'grab 250, kape 180, gcash' })

const offline = (/** @type {boolean} */ on) =>
  s.send('Network.emulateNetworkConditions', { offline: on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
const openedBefore = await k.opened()
await offline(true)
await k.down()
check(
  'no signal: it says so without recording anything',
  (await k.alert(/You’re offline. Type it for now/)) && (await k.opened()) === openedBefore,
)
await k.up()
await offline(false)
await k.shut()

await micPermission(s, APP, 'denied')
await k.down()
check(
  'a refused microphone: how to allow it, and typing is there',
  (await k.alert(/isn’t allowed to use the microphone.*Allow it/)) && (await k.typing()),
)
await s.shot('talk-refused.png')
await k.up()
await k.shut()
await micPermission(s, APP, 'granted')

// ── Less motion ──
await s.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
await k.down()
check('less motion: the same words', await k.says('I’m listening. Let go when you’re done'))
const still = await evaluate(light)
await sleep(500)
check('and a light that keeps still', still === (await evaluate(light)) && still.includes('scaleY'))
await k.slide(160)
await k.up()
await k.shut()
await s.send('Emulation.setEmulatedMedia', { features: [] })

// ── All the time there is ──
await k.down()
await k.says('I’m listening')
check(
  'the last five seconds are counted',
  await until(
    `/[1-5] seconds? left/.test(document.querySelector('[aria-label="Quick log"][role=dialog]')?.innerText)`,
    28000,
  ),
)
check('and then it reads what it has, finger down or not', await k.has(/2 to log/, 12000))
await k.up()
await k.shut()

// ── How it looks ──
for (const look of LOOKS) {
  await wear(s, look)
  await k.home()
  if (look.web) {
    await s.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'q',
      code: 'KeyQ',
      text: 'q',
      windowsVirtualKeyCode: 81,
    })
    await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'q', code: 'KeyQ', windowsVirtualKeyCode: 81 })
    check(`${look.name}: Q opens it to type`, await k.typing())
    await sleep(500)
    await s.shot(`talk-${look.name}-1.png`)
    await k.tap(/Say it instead/)
  } else {
    await k.down()
    await sleep(850)
    await s.shot(`talk-${look.name}-1.png`)
  }
  check(`${look.name}: listening`, await k.says('I’m listening'))
  const top = `(() => { const h = document.querySelector('[aria-label="Quick log"] h2').getBoundingClientRect(); return Math.round(h.top) + ',' + Math.round(h.left) })()`
  const place = await evaluate(top)
  await sleep(1000)
  await s.shot(`talk-${look.name}-2.png`)
  if (look.web) await k.tap(/Done talking/)
  else await k.up()
  await k.says('Got it')
  check(
    `${look.name}: the question has not moved`,
    place === (await evaluate(top)),
    `${place} then ${await evaluate(top)}`,
  )
  await k.has(/2 to log/)
  await sleep(700)
  await s.shot(`talk-${look.name}-3.png`)
  const box = await evaluate(
    `(() => { const r = [...document.querySelectorAll('[role=dialog]')].at(-1).getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom, wide: document.documentElement.scrollWidth - innerWidth } })()`,
  )
  check(
    `${look.name}: the list is whole, and in the middle`,
    Math.abs(box.l - box.r) < 2 && box.b >= 0 && box.wide <= 0,
    JSON.stringify(box),
  )
  await k.shut()
}
const errors = s.consoleLog
  .filter((/** @type {any} */ c) => c.type === 'error' || c.type === 'exception')
  .map((/** @type {any} */ c) => c.text.slice(0, 200))
check('no errors in the console', errors.length === 0, errors.slice(0, 3).join(' || '))
await s.close()

// ── A silent room, and a computer with no microphone ──
for (const [kind, re, name] of /** @type {Array<['silent' | 'none', RegExp, string]>} */ ([
  ['silent', /I didn’t hear anything/, 'silence is told on the phone, and never sent'],
  ['none', /There’s no microphone here/, 'no microphone: said so, and typing is there'],
])) {
  const q = await seeded({ look: LOOKS[3], extraArgs: fakeMic('silent') })
  const kq = kit(q)
  await micPermission(q, APP, 'granted')
  await kq.smart(true)
  await kq.home()
  // Chrome has no switch for having none, so the page is told what it would be.
  if (kind === 'none')
    await q.evaluate(
      `navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('none', 'NotFoundError'))`,
    )
  await q.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'q',
    code: 'KeyQ',
    text: 'q',
    windowsVirtualKeyCode: 81,
  })
  await kq.typing()
  await kq.tap(/Say it instead/)
  if (kind === 'silent') {
    await kq.says('I’m listening')
    await sleep(900)
    await kq.tap(/Done talking/)
  }
  q.check(name, (await kq.alert(re)) && (await kq.typing()) && (await kq.asked()).length === 0)
  await q.shot(`talk-${kind}.png`)
  await q.close()
}
