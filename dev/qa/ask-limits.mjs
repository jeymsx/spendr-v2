// How much Ask Spendr can take, and that it says so: sixty seconds of talking
// ends with a note and a way to say the rest, a long question counts down, and
// one that is too long is kept whole and not sent. And what is only imagined
// is never offered as something to log. Why: the owner talked for longer than
// it listened, and nothing on the screen said it had stopped.
//
// Signed in, so it needs the stand-in ('sb-localhost-auth-token'). It talks for 15 of the 60 seconds: the page's clock is wound on for the rest.
//   LOOK=phone-dark node dev/qa/ask-limits.mjs
import { fakeMic, micPermission } from './fake-mic.mjs'
import { APP, sleep } from './harness.mjs'
import { ai, inDb, LOOKS, seeded } from './seeded.mjs'

const look = LOOKS.find(l => l.name === (process.env.LOOK ?? 'phone-dark')) ?? LOOKS[1]
const s = await seeded({ look, extraArgs: fakeMic('talking') })
await micPermission(s, new URL(APP).origin, 'granted')
await s.goto(APP + '/ask', 500)
await s.until(`document.querySelector('.ask-page, .ask-pane')`, 40000)
await sleep(1200)

const field = 'textarea[aria-label="Ask Spendr"]'
const box = () => s.evaluate(`document.querySelector('.ask-field textarea').value`)
const note = () => s.evaluate(`document.querySelector('.ask-field').previousElementSibling?.innerText ?? ''`)
const saying = () => s.evaluate(`document.querySelector('.ask-field [role=status]')?.innerText ?? ''`)
const has = (/** @type {string} */ label) =>
  s.evaluate(
    `!![...document.querySelectorAll('.ask-field button')].find(b => b.ariaLabel === '${label}' && !b.disabled)`,
  )
const press = async (/** @type {string} */ name) => {
  await s.evaluate(
    `[...document.querySelectorAll('button')].filter(b => (b.ariaLabel ?? b.textContent).trim().startsWith('${name}') && !b.disabled).at(-1)?.click()`,
  )
  await sleep(400)
}
const shot = (/** @type {string} */ name) => s.shot(`ask-limit-${name}-${look.name}.png`)
const listening = () =>
  s.until(`document.querySelector('.ask-field [role=status]')?.innerText.includes('listening')`, 8000)

// ── Typing more than it takes ──
const line = 'I want to know if I can still afford this with what is left of my salary. '
await s.typeInto(field, line.repeat(18).slice(0, 1160))
await sleep(200)
s.check('near the end it counts', /^4[01] characters left$/.test(await note()), await note())
await shot('near')
await s.typeInto(field, line.repeat(19).slice(0, 1240))
await sleep(200)
s.check(
  'past it, it says by how much',
  /^\d+ characters too many\. Shorten it to send\.$/.test(await note()),
  await note(),
)
s.check('nothing is cut', (await box()).length === 1240, String((await box()).length))
s.check('and it cannot be sent', !(await has('Send')))
await shot('over')
await s.typeInto(field, '')
await sleep(200)
s.check('empty, there is no note', (await note()) === '', await note())

// ── Talking until the time runs out ──
const first = 'Let’s say I get my salary of 18,000 and a bonus of 16,000 this 2026'
await ai({ heard: first, delay: 0 })
/* A minute, wound on to its last 15 seconds: the timer that ends it and the clock it counts by. */
await s.evaluate(`(() => {
  const later = window.setTimeout
  const now = Date.now.bind(Date)
  window.setTimeout = (f, ms, ...rest) => {
    if (ms !== 59500) return later(f, ms, ...rest)
    window.setTimeout = later
    Date.now = () => now() + 45000
    return later(() => { Date.now = now; f() }, 14500)
  }
})()`)
await press('Say it instead')
if (await s.evaluate(`!!document.querySelector('[role=dialog]')`)) await press('Turn on')
s.check('it listens', !!(await listening()))
await sleep(6000)
const near = await saying()
s.check('the last ten seconds are counted', /^(\d|10) seconds? left/.test(near), near.replace(/\n/g, ' / '))
await shot('counting')
await s.until(`document.querySelector('.ask-field textarea').value`, 14000)
await sleep(500)
s.check('what was said is kept', (await box()) === first, await box())
s.check('it says the time ran out', /60 seconds/.test(await note()), await note())
s.check('and there is a way to say the rest', await has('Say the rest'))
await shot('ran-out')
await ai({ heard: 'how should I split it?', delay: 0 })
await press('Say the rest')
await listening()
await sleep(700)
await press('Done talking')
await s.until(`document.querySelector('.ask-field textarea').value.endsWith('split it?')`, 8000)
s.check('the rest goes after it', (await box()) === `${first} how should I split it?`, await box())
s.check('stopped by hand, there is no note', (await note()) === '', await note())

// ── Imagined, so not something to log ──
await ai({ question: { do: 'log' } })
const rows = () => inDb(s, `return db.transactions.count()`)
const before = await rows()
await press('Send')
await s.until(`document.querySelectorAll('[role=log] .flex-col.gap-3').length`, 12000)
await sleep(900)
const reply = await s.evaluate(`[...document.querySelectorAll('[role=log] .flex-col.gap-3')].at(-1).innerText`)
s.check('it is not offered as entries', !/Check before logging|2,026/.test(reply), reply.slice(0, 140))
s.check('and nothing was logged', (await rows()) === before)
await shot('imagined')
const errors = s.consoleLog.filter((/** @type {any} */ e) => e.type === 'error' || e.level === 'error')
s.check('nothing in the console', !errors.length, String(errors[0]?.text ?? '').slice(0, 200))
await s.close()
// The pretend microphone can hold the process open.
process.exit()
