// A whole account through a backup file and back: every table and setting, then
// a file with a card that does not add up, and the far-over-limit warning.
import { APP } from './harness.mjs'
import { inDb, LOOKS, seeded, wear } from './seeded.mjs'

const s = await seeded({ look: LOOKS[0], signedIn: false })
const read = async body => JSON.parse(await inDb(s, body))

/* Something in every table, and every setting a backup should hold. Made-up
   figures: 9,000 charged and 8,000 paid is 1,000 owed. */
await inDb(
  s,
  `
  const { BACKUP_META_KEYS } = await import('/src/features/backup/lib/backup.ts')
  const { reconcileBalances } = await import('/src/db/balances.ts')
  const at = new Date(Date.now() - 86400000).toISOString()
  const day = at.slice(0, 10)
  const put = async (name, row) => { await db.table(name).add({ syncId: crypto.randomUUID(), updatedAt: at, ...row }) }
  await db.accounts.add({ name: 'Test Card', type: 'credit', currency: 'PHP', color: '#111827', balance: 0, opening: 0, creditLimit: 500, cutoffDate: 15, dueDate: 5, sort_order: 9, qrImage: 'data:image/png;base64,iVBORw0KGgo=' })
  await db.transactions.bulkAdd([
    { txId: crypto.randomUUID(), type: 'expense', account: 'Test Card', category: 'Food', amount: 9000, date: at, description: 'Test charge', tags: ['trip'], note: 'A note', synced: 0, updatedAt: at },
    { txId: crypto.randomUUID(), type: 'transfer', fromAccount: 'BPI', toAccount: 'Test Card', amount: 8000, date: at, description: 'Test payment', synced: 0, updatedAt: at },
  ])
  await put('recurring', { name: 'Test bill', amount: 500, type: 'expense', category: 'Bills', account: 'BPI', frequency: 'monthly', nextDate: day, active: 1 })
  await put('debts', { name: 'Test debt', type: 'i_owe', amount: 700, amountPaid: 200, createdAt: at, notes: 'Half paid' })
  await put('goals', { name: 'Test goal', target: 5000, priority: 1, accounts: ['BPI'], createdAt: at })
  await put('templates', { name: 'Test lunch', type: 'expense', amount: 150, category: 'Food', account: 'Cash', createdAt: at })
  await put('challenges', { key: 'no-spend', params: { days: 3 }, startDay: day, endDay: day, status: 'won', startedAt: at, finishedAt: at })
  await put('note_folders', { name: 'Test folder', createdAt: at })
  await put('notes', { title: 'Test note', text: 'Test note', doc: { type: 'doc', content: [] }, tags: ['one'], createdAt: at, editedAt: at })
  await put('wishes', { name: 'Test wish', price: 2500, currency: 'PHP', status: 'waiting', createdAt: at })
  await put('trips', { tag: 'trip', start: day, end: day, budget: 3000, currency: 'PHP', createdAt: at })
  await db.badges.put({ key: 'first-entry', earnedAt: at, silent: true })
  await put('trash', { deletedAt: at, txs: [{ txId: crypto.randomUUID(), type: 'expense', account: 'Cash', category: 'Food', amount: 10, date: at }] })
  // Settings that nothing has read into a shape: what matters is that they come back the same.
  for (const key of ['skipConfirm', 'budgetRollover']) await db.meta.put({ key, value: true, updatedAt: at })
  await db.meta.put({ key: 'dailyNudge', value: '20:30', updatedAt: at })
  await db.meta.put({ key: 'tidyLeft', value: ['mark-1'], updatedAt: at })
  await db.meta.put({ key: 'weekTries', value: [{ week: day, category: 'Food', limit: 900, currency: 'PHP', answer: 'yes' }], updatedAt: at })
  await db.meta.put({ key: 'swept-' + day.slice(0, 7), value: 'moved', updatedAt: at })
  // The seed writes straight to the browser's database, past the hook that stamps a row's currency (db/db.ts).
  const rows = await db.transactions.toArray()
  await db.transactions.clear()
  await db.transactions.bulkAdd(rows)
  await reconcileBalances()
`,
)
await s.goto(APP + '/settings/backup', 2500)

/** Everything the app holds, less how each row is filed. */
const HELD = `
  const { BACKUP_TABLES, isBackedUpSetting } = await import('/src/features/backup/lib/backup.ts')
  const filed = new Set(['synced', 'syncedAt', 'updatedAt', 'pushed', 'balanceSent'])
  const tidy = row => Object.fromEntries(Object.entries(row).filter(([k, v]) => !filed.has(k) && v != null).sort(([a], [b]) => a.localeCompare(b)))
  const out = {}
  for (const name of BACKUP_TABLES) out[name] = (await db.table(name).toArray()).map(tidy).map(r => JSON.stringify(r)).sort()
  out.settings = (await db.meta.toArray()).filter(m => isBackedUpSetting(m.key)).map(m => JSON.stringify([m.key, m.value])).sort()
  out.look = ['spendr-theme', 'accentColor', 'spendr-style'].map(k => localStorage.getItem(k))
  return JSON.stringify(out)`

const before = await read(HELD)
for (const [name, rows] of Object.entries(before))
  if (name !== 'look') s.check(`${name} has something to save`, rows.length > 0)

const file = await inDb(
  s,
  `const { buildBackupPayload } = await import('/src/features/backup/lib/backup.ts'); return JSON.stringify(await buildBackupPayload())`,
)
s.check('the card adds up in the file', JSON.parse(file).accounts.find(a => a.name === 'Test Card').balance === -1000)

const wipe = `for (const t of db.tables) if (t.name !== 'meta') await t.clear(); await db.meta.filter(m => !['onboarded', 'seeded', 'whatsNewSeen'].includes(m.key)).delete(); return '0'`
const sheet = `document.querySelector('.sheet-panel')`
/** Pick a file in the restore sheet, the way a person does. */
const pick = async (/** @type {string} */ text) => {
  await s.goto(APP + '/settings/backup', 1500)
  await s.until(
    `[...document.querySelectorAll('button')].some(b => /Restore from a backup/.test(b.textContent))`,
    20000,
  )
  await s.evaluate(
    `[...document.querySelectorAll('button')].find(b => /Restore from a backup/.test(b.textContent)).click()`,
  )
  await s.until(`document.querySelector('input[type=file][accept*=json]')`, 8000)
  await s.evaluate(`(() => {
    const input = document.querySelector('input[type=file][accept*=json]')
    const dt = new DataTransfer()
    dt.items.add(new File([${JSON.stringify(text)}], 'spendr-backup.json', { type: 'application/json' }))
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  await s.until(`/Replace all data/.test(document.body.textContent)`, 8000)
  await s.sleep(600)
}
const confirm = async () => {
  await s.evaluate(`(() => {
    const input = document.querySelector('input[placeholder=RESTORE]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'RESTORE')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await s.sleep(200)
  await s.evaluate(`[...document.querySelectorAll('button')].find(b => /Replace my data/.test(b.textContent)).click()`)
  await s.until(`location.pathname === '/'`, 15000)
  await s.sleep(2500)
}

// Wiped, then brought back from the file alone.
await inDb(s, wipe)
await pick(file)
s.check('a file that adds up asks nothing', !(await s.evaluate(`!!${sheet}?.querySelector('[role=radio]')`)))
await confirm()
const after = await read(HELD)
for (const name of Object.keys(before)) {
  const same = JSON.stringify(before[name]) === JSON.stringify(after[name])
  const lost = same
    ? ''
    : before[name]
        .filter(r => !after[name].includes(r))
        .slice(0, 2)
        .join(' | ')
  s.check(`${name} came back the same`, same, lost)
}

// The same file as an older version wrote it, with the card's payments counted backwards.
const old = JSON.parse(file)
Object.assign(
  old.accounts.find(a => a.name === 'Test Card'),
  { opening: -16000, balance: -17000 },
)
const card = () => read(`return JSON.stringify(await db.accounts.where('name').equals('Test Card').first())`)
for (const look of [LOOKS[0], LOOKS[5]]) {
  await wear(s, look)
  await pick(JSON.stringify(old))
  s.check(
    `${look.name}: a card that does not add up is asked about`,
    await s.evaluate(`${sheet}.querySelectorAll('[role=radio]').length === 2`),
  )
  await s.evaluate(`${sheet}.querySelector('[role=radio]').scrollIntoView({ block: 'center' })`)
  await s.sleep(300)
  await s.shot(`backup-restore-${look.name}.png`)
}
await confirm()
const right = await card()
s.check(
  'the wrong figure does not come back',
  right.opening === 0 && right.balance === -1000,
  JSON.stringify([right.opening, right.balance]),
)

// 1,000 owed on a 500 limit.
for (const look of LOOKS) {
  await wear(s, look)
  await s.goto(`${APP}/accounts/${right.id}`, 1500)
  s.check(
    `${look.name}: far over its limit is said`,
    await s.until(`/500(\\.00)? over its limit/.test(document.body.textContent)`, 15000),
  )
  await s.sleep(1500)
  await s.shot(`backup-over-limit-${look.name}.png`)
}
await s.close()
