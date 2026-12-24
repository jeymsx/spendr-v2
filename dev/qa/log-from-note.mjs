// "7 to log": a note's expenses, found on the phone and logged from a list over
// the note. What it offers and what it leaves alone; going through one by one;
// that nothing is sent until smart logging is turned on, and only the lines the
// phone could not read then; the rows and balances it writes; one Undo; that a
// line is offered once, on this device and the next; and how all of it looks at
// both widths in light, dark and Lights out.
//
// Signed in, so it needs the stand-in ('sb-localhost-auth-token').
import { sleep, APP } from './harness.mjs'
import { LOOKS, seeded, wear, inDb, ai, STANDIN } from './seeded.mjs'

const s = await seeded({ look: LOOKS[1] })
const { check, until, evaluate } = s

const ago = (/** @type {number} */ n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d
}
const key = (/** @type {Date} */ d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const short = (/** @type {Date} */ d) => d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
/** "Dec 16 - 17", or "Nov 30 - Dec 1" over the end of a month. */
const range =
  ago(2).getMonth() === ago(1).getMonth()
    ? `${short(ago(2))} - ${ago(1).getDate()}`
    : `${short(ago(2))} - ${short(ago(1))}`

const TRIP = [
  'LRT gcash',
  'jeep to work - 26 (cash)',
  'beep load 100 cash',
  'mercato 185 gcash',
  'Hotel 2,450 (bpi cred)',
  'chicken 320 cash',
  '7-Eleven 75 cash',
]

const make = (/** @type {string} */ title, /** @type {string[]} */ lines) =>
  evaluate(`(async () => {
    const { createNote } = await import('/src/features/notes/lib/notes.ts')
    return createNote({ type: 'doc', content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: ${JSON.stringify(title)} }] },
      ...${JSON.stringify(lines)}.map(text => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] })),
    ] })
  })()`)
const openNote = async (/** @type {number} */ id) => {
  await s.goto(`${APP}/notes/${id}`, 1200)
  await until(`document.querySelector('.note-doc')`)
  await sleep(900)
}
const PILL = `document.querySelector('.note-to-log')`
const pill = () =>
  evaluate(`${PILL} && ${PILL}.getAttribute('aria-hidden') !== 'true' ? ${PILL}.innerText.trim() : null`)
const pillSays = (/** @type {string} */ words) =>
  until(`${PILL}?.getAttribute('aria-hidden') !== 'true' && ${PILL}?.innerText.trim() === ${JSON.stringify(words)}`)
/** The sheet on top. */
const TOP = `[...document.querySelectorAll('[role=dialog]')].filter(d => d.getClientRects().length).at(-1)`
const tap = (/** @type {RegExp} */ re, scope = TOP) =>
  evaluate(`(() => {
    const b = [...(${scope} ?? document).querySelectorAll('button')].filter(b => b.getClientRects().length && ${re}.test((b.getAttribute('aria-label') ?? '') + ' ' + b.innerText.replace(/\\s+/g, ' '))).at(0)
    b?.click()
    return !!b
  })()`)
const has = (/** @type {RegExp} */ re, ms = 6000) =>
  until(`${re}.test(${TOP}?.innerText.replace(/\\s+/g, ' ') ?? '')`, ms)
const openList = async () => {
  await evaluate(`${PILL}.querySelector('button').click()`)
  await has(/from this note/)
  await sleep(500)
}
const money = () =>
  inDb(
    s,
    `return { n: await db.transactions.count(), ...Object.fromEntries((await db.accounts.toArray()).map(a => [a.name, a.balance])) }`,
  )
const minus = (/** @type {any} */ a, /** @type {any} */ b, /** @type {string} */ k) =>
  Math.round((a[k] - b[k]) * 100) / 100

// ── Notes about something else ──
await openNote(await make('Meeting', ['Room 205 at 10am', 'call 0917 555 0123', '3 action items']))
check('a note about a meeting offers nothing', (await pill()) === null)
await openNote(await make('Monthly budget', ['food 5,000', 'transpo 2,000']))
check('a budget offers nothing', (await pill()) === null)

// ── The list ──
const trip = await make(`${range} expenses`, TRIP)
const before = await money()
await openNote(trip)
check('the note offers its seven lines', await pillSays('7 to log'), String(await pill()))
await openList()
check('all of them in one list', await has(/7 from this note/))
check(
  'the one with no amount asks for it, first',
  await until(`/LRT/.test(${TOP}.querySelector('.sheet-list')?.innerText.split('\\n')[0])`),
)
check('the button counts the six that are ready, and adds them up', await has(/Log 6 for ₱3,156/))
check('nothing was sent anywhere to read them', (await ai()).asked.length === 0)

// ── One at a time ──
await tap(/Add amount/)
await has(/1 of 7/)
check(
  'Add amount puts the caret in the amount',
  await until(`document.activeElement?.getAttribute('aria-label') === 'Amount'`),
)
await s.send('Input.insertText', { text: '25' })
await sleep(150)
await tap(/Looks right/)
check('Looks right goes on to the next', await has(/2 of 7/))
await tap(/^ ?Back/)
check('and Back to the list, where it now counts', await has(/Log 7 for ₱3,181/))
await tap(/Chicken/)
await has(/6 of 7/)
await tap(/Category/)
await until(`/Category/.test(${TOP}?.innerText) && ${TOP}.querySelectorAll('.cat-tile').length > 4`)
await sleep(300)
await evaluate(`[...${TOP}.querySelectorAll('button')].find(b => b.innerText.trim() === 'Personal').click()`)
await sleep(500)
check('its category can be changed', await has(/Personal/))
await tap(/Account/)
await until(`/GCash/.test(${TOP}?.innerText) && !/Looks right/.test(${TOP}?.innerText)`)
await sleep(300)
await tap(/^ ?GCash|GCash/)
await sleep(500)
check('and its account', await has(/Account GCash/))
await tap(/Looks right/)
await has(/7 of 7/)
await tap(/Skip/)
check('the last one goes back to the list', await has(/7 from this note/))
check('and a skipped one is out of the count', await has(/Log 6 for ₱3,106/))

// ── Smart logging: asked for once, and then only the unclear lines ──
check('it says what it could not read, and offers to', await has(/2 lines aren’t clear/))
await tap(/Read them for me/)
check('the offer says what leaves the phone, before anything does', await has(/go to Cloudflare to be read/))
check('and still nothing has', (await ai()).asked.length === 0)
await tap(/Turn on/)
await until(`/Food · GCash/.test(${TOP}?.innerText ?? '')`)
const asked = (await ai()).asked
const sent = asked.flatMap((/** @type {any} */ a) =>
  JSON.parse(a.body.messages[1].content).lines.map((/** @type {any} */ l) => l.text),
)
check(
  'it reads the two unclear lines and no others',
  sent.length === 2 && sent.every((/** @type {string} */ t) => /mercato|Hotel/.test(t)),
  JSON.stringify(sent),
)
check('and fills in what was missing', await has(/Mercato Food · GCash/))
check('without undoing what was changed by hand', await has(/Chicken Personal · GCash/))

// ── Logged ──
await tap(new RegExp(short(ago(2))))
await sleep(200)
const editedAt = await inDb(s, `return (await db.notes.get(${trip})).editedAt`)
await tap(/^ ?Log 6/)
check('it says how many were logged', await until(`/6 expenses logged/.test(document.body.innerText)`))
await sleep(600)
const after = await money()
check(
  'six rows, and each account moved by its own',
  after.n - before.n === 6 &&
    minus(after, before, 'Cash') === -126 &&
    minus(after, before, 'GCash') === -530 &&
    minus(after, before, 'BPI Credit') === -2450,
  JSON.stringify({ before, after }),
)
const rows = await inDb(
  s,
  `return (await db.transactions.orderBy('id').reverse().limit(6).toArray()).reverse().map(t => [t.description, t.amount, t.category, t.account, new Date(t.date).toLocaleDateString('en-CA'), t.type].join(' | '))`,
)
check(
  'filed as the list said, on the day chosen',
  rows.includes(`Chicken | 320 | Personal | GCash | ${key(ago(2))} | expense`) &&
    rows.includes(`Jeep to work | 26 | Transpo | Cash | ${key(ago(2))} | expense`) &&
    rows.every((/** @type {string} */ r) => r.includes(key(ago(2)))),
  rows.join('\n'),
)
check('the note has nothing left to log', await until(`${PILL}?.getAttribute('aria-hidden') === 'true'`))
const kept = await inDb(
  s,
  `const n = await db.notes.get(${trip}); return { text: n.text, edited: n.editedAt, logged: n.doc.attrs?.logged?.length }`,
)
check(
  'its words are as they were, and it does not count as edited',
  kept.text === [`${range} expenses`, ...TRIP].join('\n') && kept.edited === editedAt && kept.logged === 7,
  JSON.stringify(kept),
)

// ── Undo ──
await evaluate(`[...document.querySelectorAll('button')].find(b => b.innerText.trim() === 'Undo').click()`)
await until(`/Undone/.test(document.body.innerText)`)
await sleep(500)
check(
  'one Undo takes all of it back',
  JSON.stringify(await money()) === JSON.stringify(before),
  JSON.stringify(await money()),
)
check('and the lines can be logged again', await pillSays('7 to log'), String(await pill()))

// ── Once, whatever happens to the note after ──
await openList()
await until(`/Food · GCash/.test(${TOP}?.innerText ?? '')`)
check('opening it again asks for nothing new', (await ai()).asked.length === asked.length)
await tap(/^ ?Log 6/)
await until(`/6 expenses logged/.test(document.body.innerText)`)
check('the one with no amount is still there to log', await pillSays('1 to log'), String(await pill()))
await openNote(trip)
check('and after a restart', await pillSays('1 to log'), String(await pill()))
await evaluate(
  `(() => { const el = document.querySelector('.note-doc'); el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r) })()`,
)
// The editor takes the caret's new place a moment after it is put there.
await sleep(300)
await s.send('Input.dispatchKeyEvent', {
  type: 'keyDown',
  key: 'Enter',
  code: 'Enter',
  windowsVirtualKeyCode: 13,
  text: '\r',
})
await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
await s.send('Input.insertText', { text: 'taho 20 cash' })
await sleep(900)
check('it stays out of the way while the note is written in', (await pill()) === null)
await evaluate(`[...document.querySelectorAll('button')].find(b => b.innerText.trim() === 'Done')?.click()`)
check('a line written after is offered, and the logged ones are not', await pillSays('2 to log'), String(await pill()))
await until(`false`, 2500)
const cloud = await (await fetch(`${STANDIN}/__rows?table=notes`)).json()
check(
  'what was logged goes up with the note',
  cloud.some((/** @type {any} */ n) => n.content?.attrs?.logged?.length === 6),
  JSON.stringify(cloud.map((/** @type {any} */ n) => n.content?.attrs)),
)

// ── Logged by hand before ──
await inDb(
  s,
  `await db.transactions.add({ txId: crypto.randomUUID(), type: 'expense', amount: 145, description: 'Lunch', category: 'Food', account: 'Cash', date: new Date().toISOString(), synced: 0, updatedAt: new Date().toISOString() })`,
)
await openNote(await make('Today', ['lunch 145 cash', 'dinner 210 cash', 'jeep 13']))
check('three lines, and one of them logged by hand', await pillSays('3 to log'), String(await pill()))
await openList()
check('it is pointed out, and left out of the count', await has(/Lunch Looks logged already/))
check('the ones with no account ask once for all of them', await has(/Paid from/))
check('and which day, when the note does not say', await has(/Which day\? Today Yesterday Other/))
await tap(/Paid from/)
await until(`!/Log 1/.test(${TOP}?.innerText) && /BPI/.test(${TOP}?.innerText)`)
await sleep(300)
await tap(/GCash/)
check('and all of them have it', await has(/Log 2 for ₱223/))
await tap(/Lunch/)
await has(/Looks logged already, today/)
await tap(/Log anyway/)
await tap(/^ ?Back/)
check('unless told to log it anyway', await has(/Log 3 for ₱368/))
await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
await sleep(500)
check('closing it logs nothing', await pillSays('3 to log'))

// ── More than there is ──
await openNote(await make('Today', ['shoes 60,000 cash']))
await pillSays('1 to log')
await openList()
await tap(/^ ?Log ₱60,000/)
check('an account going below zero is asked about, over the list', (await has(/Cash/)) && (await has(/Save anyway/)))
await s.shot('log-note-below-zero.png')
await tap(/Cancel/)
await sleep(600)
await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
await sleep(500)

// ── No signal, and used up ──
await s.send('Network.emulateNetworkConditions', {
  offline: true,
  latency: 0,
  downloadThroughput: -1,
  uploadThroughput: -1,
})
await evaluate(`[...document.querySelectorAll('a,button')].length`)
await s.send('Network.emulateNetworkConditions', {
  offline: false,
  latency: 0,
  downloadThroughput: -1,
  uploadThroughput: -1,
})
await ai({ stop: 'limit-you' })
await openNote(await make('Gastos', ['pares 90 cash', 'kwek kwek 45 cash']))
await pillSays('2 to log')
await openList()
check(
  'used up for the day: it says when it is back, and the list still works',
  (await has(/It’s back after/)) && (await has(/Log both for ₱135/)),
)
await s.shot('log-note-used-up.png')
await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
await sleep(500)

// ── Not about spending after all ──
await evaluate(`document.querySelector('[aria-label="Note options"]').click()`)
await sleep(400)
await s.clickText('Don’t offer to log')
check('a note can be told to stop offering', await until(`${PILL}?.getAttribute('aria-hidden') === 'true'`))
await ai({ stop: null })

// ── How it looks ──
for (const look of LOOKS) {
  await wear(s, look)
  const id = await make(
    `${range} expenses`,
    TRIP.map((l, i) => l.replace(/\d+(?=\D*$)/, m => String(Number(m) + LOOKS.indexOf(look) + 1 + i))),
  )
  await openNote(id)
  await until(`${PILL}?.getAttribute('aria-hidden') !== 'true'`)
  await sleep(500)
  await s.shot(`log-note-${look.name}-pill.png`)
  await openList()
  await until(`/Food · GCash/.test(${TOP}?.innerText ?? '')`)
  await sleep(700)
  await s.shot(`log-note-${look.name}-list.png`)
  const fit = await evaluate(`(() => {
    const d = ${TOP}
    const list = d.querySelector('.sheet-list')
    const rows = [...list.children].filter(r => r.offsetHeight > 20)
    const box = d.getBoundingClientRect()
    const cut = [...list.querySelectorAll('span')].filter(e => e.children.length === 0 && /₱/.test(e.innerText) && (e.scrollWidth > e.clientWidth + 1 && e.clientWidth))
    return { heights: [...new Set(rows.map(r => r.offsetHeight))], wide: document.documentElement.scrollWidth - innerWidth, inside: box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight, cut: cut.length }
  })()`)
  check(
    `${look.name}: every row the same height, nothing cut or past the edge`,
    fit.heights.length === 1 && fit.wide <= 0 && fit.inside && !fit.cut,
    JSON.stringify(fit),
  )
  const shut = await evaluate(`${TOP}.getBoundingClientRect().top`)
  await tap(/Hotel/)
  await has(/of 7/)
  await sleep(500)
  await s.shot(`log-note-${look.name}-one.png`)
  check(`${look.name}: one on its own`, await has(/You wrote “bpi cred”/), String(shut))
  await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await sleep(300)
  check(`${look.name}: Escape goes back to the list, then closes it`, await has(/from this note/))
  await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await sleep(500)
}

const errors = s.consoleLog.filter(c => c.type === 'error' || c.type === 'exception').map(c => c.text.slice(0, 200))
check('no errors in the console', errors.length === 0, errors.slice(0, 3).join(' || '))
await s.close()
