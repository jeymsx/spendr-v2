import { describe, expect, it } from 'vitest'

import {
  accountLabel,
  bankBeside,
  bankOf,
  BANKS,
  bankToSave,
  isGrouped,
  knownBankIn,
  parentAtBank,
  presetBank,
} from './accountBank'
import { accountBrand } from './accountBrands'
import { PH_ACCOUNTS, PH_HOLDINGS, saysBank } from './phAccounts'

import type { Account } from '@/types'

const acct = (over: Partial<Account>) => ({ type: 'bank', balance: 0, currency: 'PHP', ...over }) as Account

describe('reading a bank off a name', () => {
  it('finds it as whole words, and not inside another one', () => {
    expect(knownBankIn('BPI Payroll')).toBe('BPI')
    expect(knownBankIn('My gotyme')).toBe('GoTyme')
    expect(knownBankIn('Shopping')).toBeNull()
    expect(knownBankIn('Travel Fund')).toBeNull()
    expect(saysBank('Union Bank', 'UnionBank')).toBe(true)
  })

  it('is what an account from before there was a bank goes by', () => {
    expect(bankOf(acct({ name: 'GoTyme' }))).toBe('GoTyme')
    expect(bankOf(acct({ name: 'BPI Payroll' }))).toBe('BPI')
    expect(bankOf(acct({ name: 'Piggy bank' }))).toBe('')
    expect(bankOf(acct({ name: 'Cash', type: 'cash' }))).toBe('')
  })

  it('gives way to the one an account says', () => {
    expect(bankOf(acct({ name: 'BPI jar', bank: 'GoTyme' }))).toBe('GoTyme')
  })
})

describe('the presets', () => {
  it('each stand for a bank, or for none', () => {
    const bank = (name: string) => presetBank([...PH_ACCOUNTS, ...PH_HOLDINGS].find(p => p.name === name)!)
    expect(bank('GoTyme')).toBe('GoTyme')
    expect(bank('UnionBank Credit Card')).toBe('UnionBank')
    expect(bank('BPI UITF')).toBe('BPI')
    expect(bank('Home Loan')).toBe('')
  })

  it('offer a bank once in the picker, not once a product', () => {
    expect(BANKS.map(b => b.name)).not.toContain('UnionBank Credit Card')
  })
})

describe('the look of an account', () => {
  it('comes from its bank, whatever it is called', () => {
    const own = accountBrand(acct({ name: 'GoTyme' }))
    const second = accountBrand(acct({ name: 'Travel Fund', bank: 'GoTyme' }))
    expect(second.key).toBe('gotyme')
    expect([second.from, second.to]).toEqual([own.from, own.to])
    expect(accountBrand(acct({ name: 'Rainy day', bank: 'Landbank' })).logoKeys).toContain('landbank')
  })

  it('keeps the name when the name says more than the bank does', () => {
    expect(accountBrand(acct({ name: 'Maya Black', type: 'credit', bank: 'Maya' })).key).toBe('maya-credit')
    expect(accountBrand(acct({ name: 'Everyday', type: 'credit', bank: 'Maya' })).key).toBe('maya-credit')
    expect(accountBrand(acct({ name: 'Everyday', type: 'ewallet', bank: 'Maya' })).key).toBe('maya')
  })

  it('is the same after a rename that stops saying the bank', () => {
    for (const before of [
      acct({ name: 'GCash', type: 'ewallet' }),
      acct({ name: 'Maya Black', type: 'credit' }),
      acct({ name: 'SPayLater', type: 'credit' }),
      acct({ name: 'BPI Payroll' }),
    ]) {
      const bank = bankToSave(before, 'Everyday', before.type, bankOf(before))
      expect(bank).toBeTruthy()
      expect(accountBrand({ ...before, name: 'Everyday', bank }).key).toBe(accountBrand(before).key)
    }
  })
})

describe('the label', () => {
  it('puts the bank beside a name that does not say it', () => {
    expect(accountLabel(acct({ name: 'Travel Fund', bank: 'GoTyme' }))).toBe('Travel Fund · GoTyme')
  })

  it('does not say it twice, or for an account that has not said one', () => {
    expect(accountLabel(acct({ name: 'GoTyme', bank: 'GoTyme' }))).toBe('GoTyme')
    expect(accountLabel(acct({ name: 'BPI Payroll', bank: 'BPI' }))).toBe('BPI Payroll')
    expect(accountLabel(acct({ name: 'Piggy bank', bank: null }))).toBe('Piggy bank')
    expect(bankBeside(null)).toBeNull()
    expect(accountLabel(undefined)).toBe('')
  })
})

describe('what an edit saves for the bank', () => {
  it('is nothing while the name still says it', () => {
    expect(bankToSave(acct({ name: 'GoTyme' }), 'GoTyme', 'bank', 'GoTyme')).toBeUndefined()
    expect(bankToSave(acct({ name: 'Piggy bank' }), 'Jar', 'bank', '')).toBeUndefined()
  })

  it('is a bank picked, changed or taken off', () => {
    expect(bankToSave(acct({ name: 'Jar' }), 'Jar', 'bank', 'GoTyme')).toBe('GoTyme')
    expect(bankToSave(acct({ name: 'Jar', bank: 'GoTyme' }), 'Jar', 'bank', 'BPI')).toBe('BPI')
    expect(bankToSave(acct({ name: 'Jar', bank: 'GoTyme' }), 'Jar', 'bank', '')).toBeNull()
    expect(bankToSave(acct({ name: 'Jar', bank: 'GoTyme' }), 'Can', 'bank', 'GoTyme')).toBeUndefined()
  })
})

describe('the account to add another one under', () => {
  it('is the one at the same bank, however it says so', () => {
    const main = acct({ id: 1, name: 'GoTyme' })
    expect(parentAtBank([main], 'GoTyme', 'bank')).toBe(main)
    const stated = acct({ id: 2, name: 'Bills', bank: 'GoTyme' })
    expect(parentAtBank([stated], 'gotyme', 'savings')).toBe(stated)
  })

  it('is the parent of one that is inside another: groups are one deep', () => {
    const main = acct({ id: 1, name: 'GoTyme' })
    const pot = acct({ id: 2, name: 'Travel Fund', bank: 'GoTyme', parentName: 'GoTyme' })
    expect(parentAtBank([pot, main], 'GoTyme', 'bank')).toBe(main)
  })

  it('prefers the one that already has accounts under it, then the one named for the bank', () => {
    const plain = acct({ id: 1, name: 'BPI', sort_order: 0 })
    const group = acct({ id: 2, name: 'BPI Payroll', sort_order: 1 })
    const child = acct({ id: 3, name: 'Rent', parentName: 'BPI Payroll' })
    expect(parentAtBank([plain, group, child], 'BPI', 'bank')).toBe(group)
    expect(parentAtBank([group, plain], 'BPI', 'bank')).toBe(plain)
  })

  it('is none for a card, a loan or an investment, on either side', () => {
    const main = acct({ id: 1, name: 'BPI' })
    for (const type of ['credit', 'loan', 'investment']) {
      expect(parentAtBank([main], 'BPI', type)).toBeNull()
      expect(parentAtBank([{ ...main, type }], 'BPI', 'bank')).toBeNull()
    }
    expect(parentAtBank([main], '', 'bank')).toBeNull()
    expect(parentAtBank([main], 'GoTyme', 'bank')).toBeNull()
  })
})

it('counts an account as grouped only when its parent is there', () => {
  const child = acct({ name: 'Rent', parentName: 'BPI' })
  expect(isGrouped(child, [child, acct({ name: 'BPI' })])).toBe(true)
  expect(isGrouped(child, [child])).toBe(false)
})
