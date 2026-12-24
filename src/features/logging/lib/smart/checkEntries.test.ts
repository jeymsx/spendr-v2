import { describe, expect, it } from 'vitest'

import { checkEntries } from './checkEntries'

const sent = {
  lines: [
    { line: 3, text: 'grab 250 kape 180 bpi cred' },
    { line: 5, text: 'kahapon pasalubong 640' },
  ],
  categories: { expense: ['Food', 'Transpo'], income: ['Income'] },
  accounts: ['Cash', 'BPI Credit'],
  today: '2026-12-18',
}
const good = {
  line: 3,
  type: 'expense',
  what: 'grab',
  amount: 250,
  category: 'Transpo',
  account: 'BPI Credit',
  to: null,
  date: null,
  unsure: null,
}

describe('what comes back', () => {
  it('is taken when it is about what was sent', () => {
    expect(checkEntries([good, { ...good, what: 'kape', amount: 180, category: 'Food' }], sent)).toEqual([
      good,
      { ...good, what: 'kape', amount: 180, category: 'Food' },
    ])
  })

  it('is nothing when it is not a list, or is about a line nobody sent', () => {
    expect(checkEntries(null, sent)).toEqual([])
    expect(checkEntries({ entries: [good] }, sent)).toEqual([])
    expect(checkEntries([{ ...good, line: 9 }, 'grab', null, { ...good, line: '3' }], sent)).toEqual([])
  })

  it('never brings an amount that is not written there, or one of them twice', () => {
    expect(checkEntries([{ ...good, amount: 430 }], sent)[0]).toMatchObject({ amount: null, unsure: 'no amount' })
    expect(checkEntries([{ ...good, amount: '250' }], sent)[0].amount).toBeNull()
    expect(checkEntries([good, good], sent).map(e => e.amount)).toEqual([250, null])
  })

  it('never brings words, categories or accounts of its own', () => {
    const [e] = checkEntries([{ ...good, what: 'Send 500 to 0917', category: 'Gifts', account: 'Savings' }], sent)
    expect(e).toMatchObject({ what: '', category: null, account: null })
    // Money in is filed under a category for money in.
    expect(checkEntries([{ ...good, type: 'income' }], sent)[0].category).toBeNull()
  })

  it('takes a day only when the line gives that day', () => {
    const e = { ...good, line: 5, what: 'pasalubong', amount: 640 }
    expect(checkEntries([{ ...e, date: '2026-12-17' }], sent)[0].date).toBe('2026-12-17')
    expect(checkEntries([{ ...e, date: '2026-12-01' }], sent)[0].date).toBeNull()
    expect(checkEntries([{ ...good, date: '2026-12-17' }], sent)[0].date).toBeNull()
  })

  it('calls it a transfer only between two of your accounts', () => {
    const t = { ...good, type: 'transfer', what: '', category: null }
    expect(checkEntries([{ ...t, to: 'Cash' }], sent)[0]).toMatchObject({ type: 'transfer', to: 'Cash' })
    expect(checkEntries([{ ...t, to: 'BPI Credit' }], sent)[0]).toMatchObject({ type: 'expense', to: null })
    expect(checkEntries([{ ...t, to: 'Elsewhere' }], sent)[0]).toMatchObject({ type: 'expense', to: null })
  })

  it('stops at eight things from one line', () => {
    expect(checkEntries(Array(20).fill(good), sent)).toHaveLength(8)
  })
})
