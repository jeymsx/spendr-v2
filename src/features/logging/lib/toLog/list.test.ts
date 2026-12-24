import { describe, expect, it } from 'vitest'

import { listOf, loggedWords, logWords, needsLook } from './list'

import type { ToLog } from './entry'
import type { Fixes } from './list'
import type { Transaction } from '@/types'

const entry = (over: Partial<ToLog> = {}): ToLog => ({
  key: '1.0',
  line: 1,
  said: 'jeep 26 cash',
  type: 'expense',
  what: 'Jeep',
  amount: 26,
  category: 'Transpo',
  account: 'Cash',
  toAccount: null,
  day: null,
  fee: null,
  ...over,
})
const DAY = '2026-12-16'
const list = (read: ToLog[], fixes: Fixes = {}, account: string | null = null, txs: Transaction[] = []) =>
  listOf(read, fixes, { day: DAY, account }, txs)

describe('what stands between a line and being logged', () => {
  it('nothing, for one with an amount and an account', () => {
    expect(list([entry()])[0].waiting).toBeNull()
  })

  it('its amount, its account, or where a transfer goes', () => {
    expect(list([entry({ amount: null })])[0].waiting).toBe('amount')
    expect(list([entry({ account: null })])[0].waiting).toBe('account')
    expect(list([entry({ type: 'transfer' })])[0].waiting).toBe('toAccount')
  })

  it('one choice of account serves every line that names none, and no other', () => {
    const read = [
      entry({ key: '1.0', account: null }),
      entry({ key: '2.0', line: 2, account: 'GCash' }),
      entry({ key: '3.0', line: 3, account: null, unknownAccount: 'metrobank' }),
    ]
    expect(list(read, {}, 'Maya').map(i => i.entry.account)).toEqual(['Maya', 'GCash', null])
  })

  it('a day of its own beats the day chosen for the list', () => {
    const read = [entry(), entry({ key: '2.0', line: 2, day: '2026-12-10' })]
    expect(list(read).map(i => i.entry.day)).toEqual([DAY, '2026-12-10'])
  })

  it('what the person changed beats what was read, and what is read later', () => {
    const fixes = { '1.0': { category: 'Personal', amount: 30 } }
    expect(list([entry()], fixes)[0].entry).toMatchObject({ category: 'Personal', amount: 30 })
    expect(list([entry({ category: 'Food' })], fixes)[0].entry.category).toBe('Personal')
  })

  it('one that looks logged already waits, until told to log it again', () => {
    const there = { id: 9, type: 'expense', amount: 26, account: 'Cash', category: 'Transpo', description: 'jeep' }
    const txs = [{ ...there, date: new Date(`${DAY}T09:00:00`).toISOString() } as Transaction]
    const [was] = list([entry()], {}, null, txs)
    expect(was.waiting).toBe('already')
    expect(was.like?.id).toBe(9)
    expect(needsLook(was)).toBe(true)
    expect(list([entry()], { '1.0': { again: true } }, null, txs)[0].waiting).toBeNull()
  })

  it('a skipped one is skipped, whatever else it lacks', () => {
    expect(list([entry({ amount: null })], { '1.0': { skip: true } })[0].waiting).toBe('skip')
  })
})

describe('what the button says', () => {
  const kape = entry({ key: '2.0', line: 2, amount: 180 })
  it.each([
    ['one', [entry({ amount: 95 })], 1, 'Log ₱95'],
    ['two of two', [entry({ amount: 250 }), kape], 2, 'Log both for ₱430'],
    ['two of three', [entry({ amount: 250 }), kape], 3, 'Log 2 for ₱430'],
    ['one of two', [kape], 2, 'Log 1 for ₱180'],
    ['centavos, only when there are some', [entry({ amount: 12.5 })], 1, 'Log ₱12.50'],
    ['no float dust in a sum', [entry({ amount: 0.1 }), entry({ amount: 0.2 })], 2, 'Log both for ₱0.30'],
    ['money in and money out do not add up', [entry(), entry({ type: 'inflow' })], 2, 'Log both'],
    ['none ready', [], 3, 'Log'],
  ])('%s', (_, ready, of, says) => {
    expect(logWords(ready, of)).toBe(says)
  })

  it('and the toast', () => {
    expect(loggedWords([entry()])).toBe('Expense logged')
    expect(loggedWords([entry(), kape])).toBe('2 expenses logged')
    expect(loggedWords([entry({ type: 'inflow' })])).toBe('Income logged')
    expect(loggedWords([entry(), entry({ type: 'transfer' })])).toBe('2 logged')
  })
})
