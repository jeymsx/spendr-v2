import { describe, expect, it } from 'vitest'

import { combinedParentBalances, railAccounts } from './homeAccounts'

import type { Account } from '@/types'

const acct = (over: Partial<Account>) => ({ type: 'bank', balance: 0, currency: 'PHP', ...over }) as Account
// Units of each currency to one dollar, as the provider sends them.
const rates = { base: 'USD', rates: { USD: 1, PHP: 50 } } as unknown as Parameters<typeof combinedParentBalances>[2]

describe('a parent account with the ones inside it', () => {
  it('is their sum, each counted once', () => {
    const all = [
      acct({ name: 'GoTyme', balance: 1000 }),
      acct({ name: 'Travel Fund', bank: 'GoTyme', parentName: 'GoTyme', balance: 200 }),
      acct({ name: 'Savings', bank: 'GoTyme', parentName: 'GoTyme', balance: 300 }),
      acct({ name: 'Cash', type: 'cash', balance: 50 }),
    ]
    expect(combinedParentBalances(all, 'PHP', rates)).toEqual({ GoTyme: 1500 })
  })

  /** Ten dollars under a peso account were added as ten pesos. */
  it("is in the parent's currency", () => {
    const all = [
      acct({ name: 'GoTyme', balance: 1000 }),
      acct({ name: 'Dollars', parentName: 'GoTyme', balance: 10, currency: 'USD' }),
    ]
    expect(combinedParentBalances(all, 'PHP', rates).GoTyme).toBeCloseTo(1500)
    expect(combinedParentBalances(all, 'PHP', null).GoTyme).toBe(1000)
  })
})

it('keeps an account whose parent is gone on the rail', () => {
  const all = [acct({ id: 1, name: 'Rent', parentName: 'Gone' }), acct({ id: 2, name: 'BPI' })]
  expect(railAccounts(all, 'phone').shown.map(a => a.name)).toEqual(['Rent', 'BPI'])
})
