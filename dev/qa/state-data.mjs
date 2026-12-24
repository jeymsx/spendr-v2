/* global indexedDB */
// The ledgers a sample never shows, laid over whatever is there: nothing at
// all, exactly one of everything (where "1 accounts" hides), and years of use.
// worst-data.mjs is the fourth, the longest words and the largest figures.
//
//   await evaluate(seedIdb())
//   await evaluate(stateData('one'))       'empty' | 'one' | 'many'
//   await reload
//
// The dev page (dev/seed-sample-data.html?data=one) uses the same four.

/* Runs in the page, handed over with toString(). */
async function lay(state) {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open('SpendrDB')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
  const names = [
    'accounts',
    'balances',
    'transactions',
    'recurring',
    'debts',
    'goals',
    'templates',
    'wishes',
    'notes',
    'note_folders',
    'trash',
    'categories',
    'meta',
  ].filter(n => db.objectStoreNames.contains(n))
  const tx = db.transaction(names, 'readwrite')
  // The categories and the settings stay: an app with nothing in it still has those.
  for (const n of names) if (n !== 'categories' && n !== 'meta') tx.objectStore(n).clear()

  const now = new Date()
  const stamp = now.toISOString()
  const at = (offset, h = 12) => {
    const d = new Date(now)
    d.setDate(d.getDate() + offset)
    d.setHours(h, 0, 0, 0)
    return d
  }
  const iso = (offset, h) => at(offset, h).toISOString()
  const day = offset => {
    const d = at(offset)
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
  }
  const put = (store, row) => {
    if (names.includes(store))
      tx.objectStore(store).put({ syncId: crypto.randomUUID(), updatedAt: stamp, demoSeed: 'sample', ...row })
  }
  const account = (id, name, type, balance, more = {}) => {
    put('accounts', { id, name, type, balance, currency: 'PHP', color: '#10b981', sort_order: id, ...more })
    if (names.includes('balances')) tx.objectStore('balances').put({ account: name, balance })
  }
  const spend = (id, more) =>
    put('transactions', {
      id,
      txId: crypto.randomUUID(),
      synced: 0,
      type: 'expense',
      category: 'Food',
      description: 'Lunch',
      account: 'Cash',
      amount: 180,
      date: iso(0, 9),
      ...more,
    })
  const note = (id, text, more = {}) =>
    put('notes', {
      id,
      doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] },
      title: text,
      text,
      folder: null,
      tags: [],
      createdAt: iso(-9),
      editedAt: iso(-1),
      ...more,
    })
  const called = name => {
    for (const key of ['displayName', 'userName']) tx.objectStore('meta').put({ key, value: name, updatedAt: stamp })
  }

  // With no account at all the app asks for setup, so nothing means one with nothing in it.
  if (state === 'empty') account(1, 'Cash', 'cash', 0)

  if (state === 'one') {
    called('🦊 Fox')
    account(1, 'Cash', 'cash', 1820)
    spend(1, {})
    put('recurring', {
      id: 1,
      name: 'Netflix',
      type: 'expense',
      category: 'Bills',
      account: 'Cash',
      amount: 549,
      frequency: 'monthly',
      nextDate: day(1),
      active: true,
    })
    put('debts', {
      id: 1,
      name: 'Lunch',
      contact: 'Jo',
      amount: 1,
      amountPaid: 0,
      type: 'owed_to_me',
      dueDate: day(1),
      createdAt: iso(-1),
    })
    put('goals', { id: 1, name: 'Fan', icon: '', target: 2000, accounts: ['Cash'], targetDate: day(31), priority: 1 })
    put('templates', { id: 1, name: 'Lunch', type: 'expense', amount: 180, category: 'Food', account: 'Cash' })
    put('wishes', {
      id: 1,
      name: 'Fan',
      price: 1200,
      currency: 'PHP',
      status: 'waiting',
      coolUntil: day(1),
      createdAt: iso(0),
    })
    const folder = crypto.randomUUID()
    put('note_folders', { id: 1, syncId: folder, name: 'Home' })
    note(1, 'Buy a fan', { folder, tags: ['home'] })
    put('trash', {
      id: 1,
      deletedAt: iso(-29),
      txs: [{ id: 99, txId: 'gone', type: 'expense', category: 'Food', account: 'Cash', amount: 1, date: iso(-29) }],
      debts: [],
      unhooked: [],
      paid: [],
      synced: 1,
    })
  }

  if (state === 'many') {
    called('王秀英')
    // Same sequence every time, so a failure can be looked at again.
    let n = 7
    const next = max => (n = (n * 1103515245 + 12345) & 0x7fffffff) % max
    const BANKS = ['BPI', 'BDO', 'Metrobank', 'GCash', 'Maya', 'UnionBank', 'Security Bank', 'RCBC', 'PNB']
    const accounts = Array.from({ length: 25 }, (_, i) =>
      i ? `${BANKS[i % BANKS.length]} ${['Savings', 'Payroll', 'Joint'][i % 3]} ${i}` : 'Cash',
    )
    accounts.forEach((name, i) => account(i + 1, name, i ? 'bank' : 'cash', 1000 + next(90000)))
    const cats = Array.from({ length: 40 }, (_, i) => `Category ${i + 1}`)
    cats.forEach((name, i) =>
      put('categories', {
        id: 100 + i,
        name,
        type: 'expense',
        color: ['#2D9DFF', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6'][i % 5],
        budget: i % 3 ? 1000 + i * 100 : 0,
        sort_order: 50 + i,
        icon: '',
      }),
    )
    // Four entries a day for two years.
    for (let i = 0; i < 2900; i++)
      spend(i + 1, {
        category: cats[next(40)],
        description: `Purchase ${i + 1}`,
        account: accounts[next(25)],
        amount: 20 + next(3000),
        date: iso(-Math.floor(i / 4), 8 + (i % 4) * 3),
      })
    for (let i = 0; i < 30; i++)
      put('recurring', {
        id: i + 1,
        name: `Bill ${i + 1}`,
        type: 'expense',
        category: 'Bills',
        account: accounts[next(25)],
        amount: 100 + next(5000),
        frequency: 'monthly',
        // Eight on one day: what a calendar cell has to fold up.
        nextDate: day(i < 8 ? 3 : next(30)),
        active: i % 9 !== 0,
      })
    for (let i = 0; i < 60; i++)
      put('debts', {
        id: i + 1,
        name: `Share ${i + 1}`,
        contact: `Person ${(i % 25) + 1}`,
        amount: 100 + next(5000),
        amountPaid: 0,
        type: i % 2 ? 'i_owe' : 'owed_to_me',
        dueDate: day(next(60) - 20),
        createdAt: iso(-30),
      })
    for (let i = 0; i < 12; i++)
      put('goals', {
        id: i + 1,
        name: `Goal ${i + 1}`,
        icon: '',
        target: 5000 * (i + 1),
        accounts: [accounts[i + 1]],
        priority: i + 1,
      })
    for (let i = 0; i < 20; i++)
      put('templates', {
        id: i + 1,
        name: `Template ${i + 1}`,
        type: 'expense',
        amount: 50 * (i + 1),
        category: cats[i],
        account: accounts[i],
      })
    for (let i = 0; i < 60; i++)
      put('wishes', {
        id: i + 1,
        name: `Wish ${i + 1}`,
        price: 100 * (i + 1),
        currency: 'PHP',
        status: 'waiting',
        coolUntil: day(next(30) - 5),
        createdAt: iso(-5),
      })
    const folders = Array.from({ length: 15 }, (_, i) => {
      const syncId = crypto.randomUUID()
      put('note_folders', { id: i + 1, syncId, name: `Folder ${i + 1}` })
      return syncId
    })
    for (let i = 0; i < 150; i++)
      note(i + 1, `Note ${i + 1}`, { folder: i % 4 ? folders[i % 15] : null, tags: [`tag-${i % 30}`, `more-${i % 7}`] })
    for (let i = 0; i < 60; i++)
      put('trash', {
        id: i + 1,
        deletedAt: iso(-(i % 29)),
        txs: [
          {
            id: 9000 + i,
            txId: 'gone-' + i,
            type: 'expense',
            description: `Purchase ${i}`,
            category: 'Food',
            account: 'Cash',
            amount: 100 + i,
            date: iso(-30),
          },
        ],
        debts: [],
        unhooked: [],
        paid: [],
        synced: 1,
      })
  }

  await new Promise((res, rej) => {
    tx.oncomplete = res
    tx.onerror = () => rej(tx.error)
  })
  db.close()
  return state + ' laid'
}

/** @param {'empty' | 'one' | 'many'} state */
export const stateData = state => `(${lay.toString()})(${JSON.stringify(state)})`
