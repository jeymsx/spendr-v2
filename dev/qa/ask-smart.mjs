// Ask Spendr with the model's help, and by voice: what it asks first, what it
// sends, and what it says when help doesn't come. The recording is made with a
// pretend microphone and the model is the stand-in's (standin/ai.mjs).
//
// Signed in, so it needs the stand-in ('sb-localhost-auth-token').
//   LOOK=phone-dark node dev/qa/ask-smart.mjs
import { fakeMic, micPermission } from './fake-mic.mjs'
import { APP, sleep } from './harness.mjs'
import { ai, inDb, LOOKS, seeded } from './seeded.mjs'

const look = LOOKS.find(l => l.name === (process.env.LOOK ?? 'phone-dark')) ?? LOOKS[1]
const s = await seeded({ look, extraArgs: fakeMic('talking') })
await micPermission(s, new URL(APP).origin, 'granted')
await s.goto(APP + '/ask', 500)
await s.until(`document.querySelector('.ask-page, .ask-pane')`, 30000)
await sleep(1500)

const replies = `document.querySelectorAll('[role=log] .flex-col.gap-3')`
const answer = () => s.evaluate(`[...${replies}].at(-1)?.innerText ?? ''`)
const wait = async (/** @type {number} */ n) => {
  await s.until(`${replies}.length > ${n}`, 12000)
  await sleep(700)
  return answer()
}
const count = () => s.evaluate(`${replies}.length`)
const ask = async (/** @type {string} */ q) => {
  const n = await count()
  await s.typeInto('textarea[aria-label="Ask Spendr"]', q)
  await sleep(150)
  await s.evaluate(`document.querySelector('[aria-label="Send"]').click()`)
  return wait(n)
}
const press = async (/** @type {string} */ name) => {
  const hit = await s.evaluate(
    `(() => { const b = [...document.querySelectorAll('button')].filter(b => (b.getAttribute('aria-label') ?? b.textContent).trim().startsWith(${JSON.stringify(name)}) && !b.disabled).at(-1); b?.click(); return !!b })()`,
  )
  await sleep(500)
  return hit
}
const shot = (/** @type {string} */ name) => s.shot(`ask-${name}-${look.name}.png`)

// ── A question the phone cannot read ──
const lost = await ask('kaya pa ba ng bulsa ko ang bagong ref na 18,500')
s.check('it offers to have it read', /turn that on/.test(lost), lost.slice(0, 120))
s.check('and has sent nothing', (await ai()).asked.length === 0)
await shot('offer')
await ai({ question: { do: 'buy', what: 'bagong ref', amount: 18500 } })
await press('See')
await sleep(500)
await shot('turn-on')
await press('Turn on')
await s.until(
  `${replies}.length && !/Turn on smart reading/.test(document.querySelector('[role=log]').innerText)`,
  12000,
)
await sleep(1200)
const read = await answer()
s.check(
  'in place of the offer, not after it',
  await s.evaluate(`document.querySelectorAll('[role=log] .self-end').length === 1`),
)
s.check('turned on, it is asked again and answered', /I can’t tell yet/.test(read), read.slice(0, 160))
const [sent] = (await ai()).asked
const said = sent ? JSON.parse(sent.body.messages[1].content) : {}
s.check(
  'only the question and names were sent',
  Object.keys(said).sort().join() === 'accounts,categories,tags,text,today',
  Object.keys(said).join(),
)
await shot('read')

// The pay lands in an account that counts as savings: one tap counts it, one takes it back.
const role = () => inDb(s, `return (await db.accounts.toArray()).find(a => a.name === 'BPI')?.role ?? null`)
const wasRole = await role()
await press('Count: Count BPI')
s.check('one tap counts the account', (await role()) === 'spending')
await press('Undo: ')
s.check('and one takes it back', (await role()) === wasRole)
await press('Count: Count BPI')
await shot('counted')
const known = await ask('How much do I have left?')
s.check('counted, there is a figure', /₱/.test(known), known.slice(0, 120))
s.check('a question the phone knows is not sent', (await ai()).asked.length === 1)

await ai({ stop: 'limit-you' })
const used = await ask('uubra pa ba ang extra rice lifestyle ko')
s.check('at the limit it says so', /used today|back after/.test(used), used.slice(0, 160))
await ai({ stop: null })

// ── Saying it ──
await ai({ heard: 'How much do I have left?', delay: 900 })
let n = await count()
s.check('there is a microphone', await press('Say it instead'))
await s.until(`document.querySelector('.ask-field [role=status]')?.innerText.includes('listening')`, 8000)
await sleep(900)
await shot('listening')
await press('Done talking')
await sleep(400)
await shot('reading')
const box = () => s.evaluate(`document.querySelector('.ask-field textarea').value`)
/** What was said, once it is in the box, with nothing sent yet. */
const landed = async (/** @type {string} */ words) =>
  (await s.until(`document.querySelector('.ask-field textarea').value === ${JSON.stringify(words)}`, 8000)) !== false &&
  (await box()) === words &&
  (await count()) === n
s.check('what was said is in the box, not sent', await landed('How much do I have left?'))
await sleep(300)
await shot('landed')
await press('Send')
const heard = await wait(n)
s.check('what was said is asked', /₱/.test(heard), heard.slice(0, 120))
s.check(
  'and shown as mine',
  await s.evaluate(`[...document.querySelectorAll('[role=log] .self-end')].at(-1)?.innerText.startsWith('How much')`),
)
// As long as anybody says in half a minute: all of it can be read, and the button stays put.
const long =
  'Nag-grab ako ng two fifty kanina tapos nag-lunch kami sa Jollibee, mga four hundred eighty yun, then coffee one eighty, at nagbayad din ako ng parking na sixty pesos sa mall'
await ai({ heard: long, delay: 0 })
n = await count()
await press('Say it instead')
await s.until(`document.querySelector('.ask-field [role=status]')?.innerText.includes('listening')`, 8000)
await sleep(700)
await press('Done talking')
s.check('a long one lands whole', await landed(long))
await sleep(300)
s.check(
  'and the box grows to show it',
  await s.evaluate(
    `(() => { const t = document.querySelector('.ask-field textarea'); return t.scrollHeight - t.clientHeight <= 1 })()`,
  ),
)
s.check(
  'with the last answer still in view',
  await s.evaluate(
    `(() => { const l = document.querySelector('[role=log]'); return l.scrollHeight - l.scrollTop - l.clientHeight < 3 })()`,
  ),
)
await shot('landed-long')
await s.typeInto('textarea[aria-label="Ask Spendr"]', '')
await sleep(200)
await ai({ heard: 'grab 250, kape 180, gcash', delay: 0 })
n = await count()
await press('Say it instead')
await s.until(`document.querySelector('.ask-field [role=status]')?.innerText.includes('listening')`, 8000)
await sleep(700)
await press('Done talking')
s.check('and so is spending said aloud', await landed('grab 250, kape 180, gcash'))
await press('Send')
const log = await wait(n)
s.check('spending said aloud is a list to log', /250/.test(log) && /180/.test(log), log.slice(0, 120))
await shot('voice-log')
const rows = () => inDb(s, `return db.transactions.count()`)
const before = await rows()
await press('Say it instead')
await s.until(`document.querySelector('.ask-field [role=status]')?.innerText.includes('listening')`, 8000)
const asked = (await ai()).asked.length
await press('Cancel')
await sleep(600)
s.check('Cancel sends nothing', (await ai()).asked.length === asked && (await rows()) === before)
s.check('and the field is a field again', await s.evaluate(`!document.querySelector('.ask-field [role=status]')`))

const errors = s.consoleLog.filter((/** @type {any} */ e) => e.type === 'error' || e.level === 'error')
s.check(
  'nothing in the console',
  errors.length === 0,
  errors
    .slice(0, 3)
    .map((/** @type {any} */ e) => (e.text ?? '').slice(0, 200))
    .join(' | '),
)
await s.close()
// The pretend microphone can hold the process open.
process.exit()
