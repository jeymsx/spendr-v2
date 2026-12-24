/* global indexedDB */
// The realistic worst case, laid over seed.mjs's ledger: the longest names the
// forms accept, a house loan's figures, bills that are late, a one-letter
// name, an emoji first. Everything here is something a person could type;
// nothing is random filler. See worst-case.mjs for the check that uses it.
//
//   await evaluate(seedIdb({ version }))
//   await evaluate(worstData())
//   await reload

/* Runs in the page. A real function handed over with toString(), so its
   regexes and backslashes need no doubling. */
async function lay() {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open('SpendrDB')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
  const names = [
    'accounts',
    'balances',
    'transactions',
    'categories',
    'recurring',
    'debts',
    'goals',
    'templates',
    'wishes',
    'notes',
    'note_folders',
    'trash',
    'meta',
  ].filter(n => db.objectStoreNames.contains(n))
  const tx = db.transaction(names, 'readwrite')
  const now = new Date()
  const stamp = now.toISOString()
  const at = (offset, h = 12) => {
    const d = new Date(now)
    d.setDate(d.getDate() + offset)
    d.setHours(h, 0, 0, 0)
    return d
  }
  const iso = offset => at(offset).toISOString()
  const day = offset => {
    const d = at(offset)
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
  }
  const put = (store, row) => {
    if (names.includes(store))
      tx.objectStore(store).put({ syncId: crypto.randomUUID(), updatedAt: stamp, demoSeed: 'sample', ...row })
  }

  for (const key of ['displayName', 'userName'])
    tx.objectStore('meta').put({ key, value: 'Aleksandra Wiśniewska-Kowalczyk', updatedAt: stamp })

  // 40 characters is what the account form takes.
  const SAVINGS = 'BPI Family Savings Payroll Account Joint'
  const CARD = 'Metrobank Titanium Mastercard Supplement'
  const LOAN = 'Pag-IBIG Housing Loan Bacoor Cavite Unit'
  const accounts = [
    { id: 21, name: SAVINGS, type: 'bank', balance: 1234567.89, color: '#ef4444' },
    {
      id: 22,
      name: CARD,
      type: 'credit',
      balance: -148250.75,
      creditLimit: 150000,
      statementDate: 25,
      dueDate: 15,
      cutoffDate: 25,
      minimumPayment: 7412.54,
      color: '#7c3aed',
    },
    {
      id: 23,
      name: LOAN,
      type: 'loan',
      balance: -4850000,
      minimumPayment: 38750.25,
      dueDate: Math.max(1, now.getDate() - 1),
      interestRate: 0.52,
      color: '#0ea5e9',
    },
    { id: 24, name: 'J', type: 'cash', balance: 0, color: '#10b981' },
    {
      id: 25,
      name: 'COL Financial Index Fund Investments',
      type: 'bank',
      kind: 'investment',
      investedStart: 1000000,
      valuedAt: iso(-3),
      balance: 1348912.37,
      color: '#f59e0b',
    },
  ]
  accounts.forEach((a, i) => {
    put('accounts', { currency: 'PHP', sort_order: 10 + i, ...a })
    if (names.includes('balances')) tx.objectStore('balances').put({ account: a.name, balance: a.balance })
  })

  // 30 characters is what the category form takes.
  const cats = [
    ['Household supplies and repairs', 'expense', '#0ea5e9', 96500.5],
    ['Paghahandasalubong', 'expense', '#8b5cf6', 1],
    ['Freelance design retainers', 'inflow', '#22c55e', 0],
  ]
  cats.forEach(([name, type, color, budget], i) =>
    put('categories', { id: 40 + i, name, type, color, budget, sort_order: 20 + i, icon: '' }),
  )

  let id = 9000
  const row = r => {
    if (names.includes('transactions'))
      tx.objectStore('transactions').put({
        id: id++,
        txId: crypto.randomUUID(),
        synced: 0,
        updatedAt: stamp,
        demoSeed: 'sample',
        ...r,
      })
  }
  // 100 characters is what a description takes.
  const LONG = 'Replacement inverter aircon for the master bedroom with installation, bracket and two-year warranty'
  row({ type: 'expense', category: cats[0][0], description: LONG, account: SAVINGS, amount: 128999.75, date: iso(-1) })
  row({ type: 'expense', category: cats[0][0], description: LONG, account: CARD, amount: 148250.75, date: iso(-35) })
  row({ type: 'expense', category: cats[1][0], description: 'J', account: 'J', amount: 0.25, date: iso(-1) })
  row({
    type: 'expense',
    category: 'Others',
    description: 'https://example.com/orders/9f8e7d6c5b4a4c3d8e2f1a0b9c8d7e6f?ref=receipt-email',
    account: 'GCash',
    amount: 1499,
    date: iso(-2),
  })
  // Words typed or pasted by someone else: two lines in one, a stack of marks
  // over the letters, markup that is only text, right to left, no words at all,
  // and a category that has since been deleted.
  const typed = [
    ['Line one of the receipt\nLine two of it', 'Food'],
    ['Phở bò Đặng Thị Ngọc Hân', 'Food'],
    ['Cable <b>HDMI</b> &amp; **adapter**', 'Shopping'],
    ['نور الهدى عبد الرحمن', 'Others'],
    ['', 'Food'],
    ['Old gym membership', 'A category since deleted'],
  ]
  typed.forEach(([description, category], i) =>
    row({
      type: 'expense',
      category,
      description,
      account: i === 5 ? 'An account since closed' : 'Cash',
      amount: 95 + i,
      date: iso(0),
    }),
  )
  row({
    type: 'transfer',
    category: 'Transfer',
    description: 'Monthly savings for the house',
    fromAccount: SAVINGS,
    toAccount: CARD,
    amount: 98765.43,
    date: iso(-2),
  })
  row({
    type: 'inflow',
    category: cats[2][0],
    description: 'Northwind Industries Holdings quarterly retainer',
    account: SAVINGS,
    amount: 1185000.5,
    date: iso(-3),
  })

  // 60 characters is what the bill form takes. Late, due today and to come,
  // with every badge a row can wear.
  const rec = [
    [
      'Meralco electricity for the Quezon City apartment, 2nd floor',
      'expense',
      'Bills',
      SAVINGS,
      18432.75,
      -12,
      'monthly',
    ],
    ['PLDT Home Fibr Unli All 2099 with Netflix and landline', 'expense', cats[0][0], CARD, 2099, 0, 'monthly'],
    // The same as the first until its last words.
    [
      'Meralco electricity for the Quezon City apartment, 3rd floor',
      'expense',
      'Bills',
      SAVINGS,
      9120.4,
      -1,
      'monthly',
    ],
    ['Condominium association dues', 'expense', 'Bills', SAVINGS, 108500.5, 1, 'quarterly'],
    ['J', 'expense', 'Others', 'J', 1, 3, 'weekly'],
    ['Northwind Industries Holdings payroll, net of tax', 'inflow', cats[2][0], SAVINGS, 185000.5, -1, 'semimonthly'],
  ]
  rec.forEach(([name, type, category, account, amount, due, frequency], i) =>
    put('recurring', {
      id: 60 + i,
      name,
      type,
      category,
      account,
      amount,
      frequency,
      nextDate: day(due),
      active: true,
    }),
  )
  put('recurring', {
    id: 70,
    name: 'Emergency fund on every payday',
    type: 'transfer',
    category: 'Transfer',
    account: SAVINGS,
    toAccount: 'COL Financial Index Fund Investments',
    amount: 25000,
    frequency: 'semimonthly',
    semiDays: [15, 31],
    nextDate: day(-2),
    active: true,
  })
  put('recurring', {
    id: 71,
    name: 'Converge FiberX 1500 at the old address, on hold',
    type: 'expense',
    category: 'Bills',
    account: 'GCash',
    amount: 1500,
    frequency: 'monthly',
    nextDate: day(9),
    active: false,
  })

  const people = [
    ['Aircon share', 'Aleksandra Wiśniewska-Kowalczyk', 64499.88, 'owed_to_me', -4],
    ['Deposit for the Bacoor unit, first tranche', 'Christopher Alexander Montgomery III', 250000, 'i_owe', 2],
    ['Snacks', '🦊 Fox', 35, 'owed_to_me', 20],
    ['Load', 'J', 1, 'i_owe', 1],
  ]
  people.forEach(([name, contact, amount, type, due], i) =>
    put('debts', { id: 80 + i, name, contact, amount, amountPaid: 0, type, dueDate: day(due), createdAt: iso(-30) }),
  )

  // Two deletions, one of a purchase with a refund: "Put back all".
  const gone = (id, amount, extra) => ({
    id,
    txId: 'gone-' + id,
    type: 'expense',
    description: 'Replacement inverter compressor for the bedroom aircon, 2nd floor',
    category: 'Others',
    account: SAVINGS,
    amount,
    date: iso(-3),
    ...extra,
  })
  put('trash', {
    id: 95,
    deletedAt: iso(-29),
    txs: [gone(9501, 128999.75)],
    debts: [],
    unhooked: [],
    paid: [],
    synced: 1,
  })
  put('trash', {
    id: 96,
    deletedAt: iso(-1),
    txs: [gone(9601, 4850), gone(9602, 350, { type: 'refund', linkedTxId: 'gone-9601' })],
    debts: [],
    unhooked: [],
    paid: [],
    synced: 1,
  })

  put('goals', {
    id: 90,
    name: 'House and lot in Tagaytay with a garden',
    icon: '',
    target: 12500000,
    accounts: [SAVINGS],
    targetDate: day(900),
    priority: 2,
  })
  put('goals', { id: 91, name: 'J', icon: '', target: 1, accounts: ['J'], priority: 3 })
  put('templates', {
    id: 95,
    name: 'Weekly groceries at Landers Alabang West',
    type: 'expense',
    amount: 12850.75,
    category: cats[0][0],
    account: SAVINGS,
  })

  const wish = r => put('wishes', { currency: 'PHP', status: 'waiting', createdAt: iso(-5), ...r })
  wish({
    id: 100,
    name: 'Herman Miller Aeron chair, size B, graphite, refurbished',
    price: 128999.75,
    coolUntil: day(-1),
    link: 'https://example.com/listings/9f8e7d6c5b4a4c3d8e2f1a0b9c8d7e6f?ref=wishlist',
    note: 'Ask whether the seller delivers to Quezon City, and whether the warranty moves with it.',
  })
  wish({ id: 101, name: 'J', price: 1, coolUntil: day(12) })

  const FOLDER = crypto.randomUUID()
  put('note_folders', { id: 110, syncId: FOLDER, name: 'House repairs and renovations' })
  const text = 'Questions for the contractor before the second payment goes out, and what the first one covered'
  put('notes', {
    id: 120,
    doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] },
    title: text,
    text,
    folder: FOLDER,
    tags: ['renovation', 'second-payment', 'contractor', 'bacoor'],
    createdAt: iso(-9),
    editedAt: iso(-1),
  })

  await new Promise((res, rej) => {
    tx.oncomplete = res
    tx.onerror = () => rej(tx.error)
  })
  db.close()
  return 'worst case laid'
}

export const worstData = () => `(${lay.toString()})()`
