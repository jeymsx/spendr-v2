// Advice from Ask Spendr: asked for before anything is sent, what is sent then,
// what is made of the reply, a follow-up, a button with its Undo, what it
// declines without asking anybody, and a split of money that is not here yet.
// The model is the stand-in's (standin/ai.mjs); the server's rules are real.
//
// Signed in, so it needs the stand-in ('sb-localhost-auth-token').
//   LOOK=phone-dark node dev/qa/ask-advice.mjs
import { APP, sleep } from './harness.mjs'
import { ai, inDb, LOOKS, seeded } from './seeded.mjs'

const look = LOOKS.find(l => l.name === (process.env.LOOK ?? 'phone-dark')) ?? LOOKS[1]
const s = await seeded({ look })
await s.goto(APP + '/ask', 500)
await s.until(`document.querySelector('.ask-page, .ask-pane')`, 30000)
await sleep(1500)

const replies = `document.querySelectorAll('[role=log] .flex-col.gap-3')`
const answer = () => s.evaluate(`[...${replies}].at(-1)?.innerText ?? ''`)
const count = () => s.evaluate(`${replies}.length`)
const ask = async (/** @type {string} */ q) => {
  const n = await count()
  await s.typeInto('textarea[aria-label="Ask Spendr"]', q)
  await sleep(150)
  await s.evaluate(`document.querySelector('[aria-label="Send"]').click()`)
  await s.until(`${replies}.length > ${n}`, 15000)
  await sleep(700)
  return answer()
}
const press = async (/** @type {string} */ name) => {
  const hit = await s.evaluate(
    `(() => { const b = [...document.querySelectorAll('button')].filter(b => (b.getAttribute('aria-label') ?? b.textContent).trim().startsWith(${JSON.stringify(name)}) && !b.disabled).at(-1); b?.click(); return !!b })()`,
  )
  await sleep(600)
  return hit
}
const shot = (/** @type {string} */ name) => s.shot(`advice-${name}-${look.name}.png`)
/** What went out with a list of totals, oldest first. */
const totals = async () =>
  (await ai()).asked
    .map((/** @type {any} */ a) => JSON.parse(a.body.messages?.[1]?.content ?? '{}'))
    .filter((/** @type {any} */ b) => b.facts)

// ── Declined here ──
const stocks = await ask('Which stocks should I buy?')
s.check('it does not pick stocks', /I don’t pick investments/.test(stocks), stocks.slice(0, 120))
const loan = await ask('Should I take a loan at 3,000 a month?')
s.check('nor say yes or no to a loan', /Whether to borrow is your call/.test(loan), loan.slice(0, 160))
await shot('declined')

// ── Money that is not here yet ──
const split = await ask('Let’s say I get my salary of 18,000 and a bonus of 16,000 this 2026, how should I split it?')
s.check('an imagined salary is split', /₱34,000/.test(split) && /Everyday|Bills/.test(split), split.slice(0, 200))
s.check('nothing so far was sent', (await ai()).asked.length === 0)
await shot('split')

// ── Asked first ──
const q = 'How do I pay off my card sooner?'
await ai({
  question: { do: 'advice', look: ['cards', 'income', 'goals'] },
  advice: {
    say: 'Pay the card before anything else. You usually have {{spare}} left over in a month, so put that on it before goal 1.',
    used: ['cards', 'spare'],
    do: [{ do: 'limit', category: 'Shopping' }, { do: 'payday' }],
  },
})
const offer = await ask(q)
s.check('it asks before it advises', /if you turn that on/.test(offer), offer.slice(0, 120))
s.check('and has sent nothing', (await ai()).asked.length === 0)
await press('See')
await sleep(500)
s.check('it says what is sent', await s.evaluate(`/only the totals it needs/.test(document.body.innerText)`))
await shot('turn-on')
await press('Turn on')
await s.until(
  `!/if you turn that on/.test(document.querySelector('[role=log]').innerText) && ${replies}.length > 3`,
  15000,
)
await sleep(1200)
const advice = await answer()
s.check('turned on, it advises', /Pay the card before anything else/.test(advice), advice.slice(0, 200))
const goal = await inDb(
  s,
  `return (await db.goals.toArray()).filter(g => !g.archivedAt).sort((a, b) => a.priority - b.priority)[0]?.name ?? null`,
)
s.check(
  'goals have their names again',
  !/goal 1/.test(advice) && (!goal || advice.includes(goal)),
  advice.slice(0, 200),
)
await shot('given')

// ── What went out ──
const [sent] = await totals()
const out = JSON.stringify(sent ?? {})
s.check(
  'the question and its totals, and nothing else',
  Object.keys(sent ?? {})
    .sort()
    .join() === 'before,facts,text,today',
)
const mine = await inDb(
  s,
  `const [a, g, r, t] = await Promise.all([db.accounts.toArray(), db.goals.toArray(), db.recurring.toArray(), db.transactions.toArray()])
   const cats = new Set((await db.categories.toArray()).map(c => c.name))
   return [...new Set([...a, ...g, ...r].map(x => x.name).concat(t.map(x => x.description)))].filter(n => n && n.length > 3 && !cats.has(n))`,
)
const told = mine.filter((/** @type {string} */ n) => out.includes(n))
s.check(`none of ${mine.length} accounts, goals, bills or entries is named in it`, told.length === 0, told.join(', '))

// ── Leaning on the last answer ──
await ai({
  question: { do: 'lost' },
  advice: { say: 'Because interest costs more than savings earn.', used: [], do: [] },
})
const why = await ask('Why?')
s.check('“Why?” is about the last answer', /Because interest/.test(why), why.slice(0, 120))
const last = (await totals()).at(-1)
s.check(
  'which goes with it, goals still without names',
  last?.before?.[0]?.asked === q && /goal 1/.test(last.before[0].told),
)
await shot('why')

// ── A number of its own ──
await ai({
  question: { do: 'advice', look: ['income'] },
  advice: { say: 'Put away ₱4,321 a month.', used: ['spare'], do: [] },
})
const before = (await ai()).asked.length
const made = await ask('Any tips for next year?')
s.check('is never shown', !/4,321/.test(made) && /here are your numbers/.test(made), made.slice(0, 160))
s.check('after one more try', (await ai()).asked.length - before === 3)
await shot('made-up')

// ── Something to do about it ──
await ai({ advice: { say: 'Not yet. Save for it first.', used: ['spare'], do: [{ do: 'goal', name: 'laptop' }] } })
const goals = () => inDb(s, `return db.goals.count()`)
const had = await goals()
await ask('Any tips for getting a laptop for 45,000?')
await shot('button')
/** The database is written after the tap, and later still on a busy computer. */
const settles = async (/** @type {number} */ n) => {
  const from = Date.now()
  while ((await goals()) !== n && Date.now() - from < 6000) await sleep(150)
  return { ok: (await goals()) === n, ms: Date.now() - from }
}
await press('Start')
const made1 = await settles(had + 1)
s.check('one tap starts a goal', made1.ok, `${made1.ms} ms`)
const undo = await press('Undo')
const back = await settles(had)
s.check('and one takes it back', undo && back.ok, `${undo ? 'pressed' : 'no Undo to press'}, ${back.ms} ms`)

// ── No help today ──
await ai({ stop: 'limit-you' })
const none = await ask('Any tips for a wedding next year?')
s.check('at the limit it says so', /used today|back after/.test(none), none.slice(0, 120))
await ai({ stop: null })

// ── Its switch ──
await s.goto(APP + '/settings/preferences', 1500)
const at = `[...document.querySelectorAll('[role=switch]')].find(b => /^Advice/.test(b.getAttribute('aria-label') ?? b.textContent.trim()))`
await s.until(at, 15000)
s.check('it is on in Preferences', await s.evaluate(`${at}?.getAttribute('aria-checked') === 'true'`))
await s.evaluate(`document.querySelector('#smart-logging')?.scrollIntoView({ block: 'center' })`)
await sleep(500)
await shot('switch')
await s.evaluate(`${at}?.click()`)
await sleep(500)
s.check('and goes off there', await s.evaluate(`${at}?.getAttribute('aria-checked') === 'false'`))
const errors = s.consoleLog.filter((/** @type {any} */ e) => e.type === 'error' || e.level === 'error')
s.check(
  'nothing in the console but the refusals',
  errors.every((/** @type {any} */ e) => /429|502|Failed to load/.test(e.text ?? '')),
  String(errors[0]?.text ?? '').slice(0, 200),
)
await s.close()
process.exit()
