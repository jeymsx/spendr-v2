import { describe, expect, it } from 'vitest'

import { quickParse } from './quickParse'
import { amountSpots } from './quickParse/amounts'
import { readDays } from './quickParse/dates'

/** Lines as people write them in notes, all made up. Which number is the money, which account, which day. */
const ctx = {
  accounts: [
    { name: 'Cash', type: 'cash' },
    { name: 'GCash', type: 'ewallet' },
    { name: 'BPI', type: 'bank' },
    { name: 'BPI Credit', type: 'credit' },
    { name: 'Maya Savings', type: 'ewallet' },
    { name: 'UnionBank', type: 'bank' },
  ],
  categories: ['Food', 'Transpo', 'Groceries', 'Bills', 'Shopping', 'Travel'].map(name => ({ name })),
  today: new Date('2026-12-18T10:00:00'),
}
const read = (s: string, over = {}) => quickParse(s, { ...ctx, ...over })

describe('which number is the money', () => {
  it.each<[string, number | null]>([
    // Numbers inside names
    ['7-eleven 75', 75],
    ['7-Eleven - 75', 75],
    ['75 7-eleven', 75],
    ['7 eleven water 28', 28],
    ['7/11 snacks 64.50', 64.5],
    ['7-11 55', 55],
    ['7-eleven', null],
    ['lrt 2 to work 25', 25],
    ['25 lrt 2', 25],
    ['lrt 20', 20],
    ['mrt 3 28', 28],
    ['LRT-1 30', 30],
    ['2nd floor cafe 180', 180],
    ['180 2nd floor cafe', 180],
    ['2nd floor cafe', null],
    ['3rd wave coffee - 160', 160],
    ['terminal 3 food 350', 350],
    ['toll gate 45', 45],
    ['3-in-1 coffee 12', 12],
    ['2go ticket 1,850', 1850],
    ['iphone 15 case 350', 350],
    ['size 38 shoes 1200', 1200],
    ['buy 1 take 1 pizza 349', 349],
    ['room 1204 rent 12,000', 12000],
    ['hotel room 1500', 1500],
    // After a dash, a colon, an equals
    ['jeep to work - 26 (cash)', 26],
    ['jeep to work – 26', 26],
    ['Lunch: 145', 145],
    ['merienda = 60', 60],
    ['tric-15', 15],
    ['dinner w/ friends -450', 450],
    // k
    ['rent 12k', 12000],
    ['1.5k shoes', 1500],
    ['hotel 2.45k bpi cred', 2450],
    ['5km run shirt 300', 300],
    ['250 kape', 250],
    // Marks and words
    ['₱85 milk tea', 85],
    ['PHP 1,250.75 groceries', 1250.75],
    ['P150 load', 150],
    ['p35 kwek kwek', 35],
    ['150php ulam', 150],
    ['taho 20 pesos', 20],
    ['pan de sal 50 piso', 50],
    // How many, how much of it, how long
    ['2 coffee 240', 240],
    ['5 candy 20', 20],
    ['3 pcs siomai 45', 45],
    ['rice 25kg 1300', 1300],
    ['coke 1.5l 95', 95],
    ['hotel 3 nights 4500', 4500],
    ['load 99 7 days', 99],
    ['parking 2hrs 60', 60],
    ['eggs 1 dozen 110', 110],
    ['pair of socks x2 180', 180],
    ['20% off shirt 400', 400],
    ['1/2 kilo pork 190', 190],
    // Times and dates
    ['7:30 grab 210', 210],
    ['10pm mcdo 189', 189],
    ['dec 17 grab 180', 180],
    ['17 dec grab 180', 180],
    ['12/17 lunch 120', 120],
    // Lists
    ['1. jeep 13', 13],
    ['2) kape 45', 45],
    ['- tubig 15', 15],
    ['• pamasahe 26', 26],
    // Not money at all
    ['call ana 09171234567', null],
    ['iphone 15', null],
    ['dec 17', null],
    // A year, and not two thousand pesos
    ['let’s say this 2026', null],
    ['insurance dec 24, 2026 4,000', 4000],
    ['since 2025 dues 300', 300],
    ['cash in 2025', 2025],
    ['shoes 2030', 2030],
    ['3 nights hotel', null],
    ['souvenirs', null],
    ['pasalubong for mama', null],
  ])('%s', (line, amount) => {
    expect(read(line).amount).toBe(amount)
  })

  it('knows when it cannot tell', () => {
    const [a, b] = amountSpots('dinner 500 600')
    expect([a.amount, b.amount]).toEqual([500, 600])
  })
})

describe('which account it was', () => {
  it.each<[string, string | null]>([
    ['hotel 2,450 (bpi cred)', 'BPI Credit'],
    ['hotel 2,450 bpi cc', 'BPI Credit'],
    ['hotel 2,450 BPI credit', 'BPI Credit'],
    ['hotel 2,450 bpi', 'BPI'],
    ['jeep to work - 26 (cash)', 'Cash'],
    ['kape 120 g cash', 'GCash'],
    ['kape 120 gcsah', 'GCash'],
    ['kape 120 gkash', 'GCash'],
    ['kape 120 maya', 'Maya Savings'],
    ['kape 120 maya sav', 'Maya Savings'],
    ['shoes 900 union bank', 'UnionBank'],
    ['shoes 900 unionbnk', 'UnionBank'],
    // A word that only looks like one
    ['mayo 85', null],
    ['for mama 500', null],
    ['bank charge 15', null],
    ['kape 120', null],
  ])('%s', (line, account) => {
    expect(read(line).account).toBe(account)
  })

  it('does not settle for a different account of the same bank', () => {
    const accounts = [
      { name: 'Cash', type: 'cash' },
      { name: 'BPI Savings', type: 'bank' },
    ]
    const r = read('hotel 2,450 (bpi cred)', { accounts })
    expect([r.account, r.unknownAccount]).toEqual([null, 'bpi cred'])
    expect(read('hotel 2,450 (bpi)', { accounts }).account).toBe('BPI Savings')
    // A card that is only called BPI is still the card.
    expect(read('hotel 2,450 bpi cred', { accounts: [{ name: 'BPI', type: 'credit' }] }).account).toBe('BPI')
  })

  it('says it was a guess, and at what', () => {
    expect(read('hotel 2,450 bpi cred').matched.account).toEqual({
      via: 'typo',
      value: 'BPI Credit',
      typed: 'bpi cred',
    })
    expect(read('hotel 2,450 bpi credit').matched.account).toEqual({ via: 'name', value: 'BPI Credit' })
  })

  it('never takes a category or a shop for half an account', () => {
    const accounts = [{ name: 'Food Fund' }, { name: 'Grab Wallet' }, { name: 'Cash' }]
    expect(read('food 150', { accounts }).account).toBeNull()
    expect(read('grab 150', { accounts }).account).toBeNull()
    expect(read('150 grab wallet', { accounts }).account).toBe('Grab Wallet')
  })

  it('does not take going to work for a transfer', () => {
    const r = read('jeep to work - 26 (cash)')
    expect([r.type, r.transferIssue, r.account]).toEqual(['expense', undefined, 'Cash'])
    expect(read('1000 from bpi to g cash')).toMatchObject({ type: 'transfer', fromAccount: 'BPI', toAccount: 'GCash' })
    expect(read('500 from cash to gotyme').transferIssue).toEqual({ reason: 'unknown-account', typed: 'gotyme' })
  })
})

describe('money in, and words that only contain it', () => {
  it.each([
    ['sahod 25000', 'inflow'],
    ['refunded 300 shopee', 'inflow'],
    ['soldering iron 350', 'expense'],
    ['reallowances 300', 'expense'],
  ])('%s', (line, type) => {
    expect(read(line).type).toBe(type)
  })
})

describe('days written out', () => {
  const today = new Date('2026-12-18T10:00:00')
  it.each<[string, string[] | null]>([
    ['Dec 17', ['2026-12-17']],
    ['dec. 17 grab', ['2026-12-17']],
    ['17 December', ['2026-12-17']],
    ['December 17, 2025', ['2025-12-17']],
    ['12/17', ['2026-12-17']],
    ['12/17/25', ['2025-12-17']],
    ['Dec 16-18 trip', ['2026-12-16', '2026-12-17', '2026-12-18']],
    ['Dec 16 – 17', ['2026-12-16', '2026-12-17']],
    ['16-17 dec', ['2026-12-16', '2026-12-17']],
    ['Nov 30 to Dec 2', ['2026-11-30', '2026-12-01', '2026-12-02']],
    // Only days there have been
    ['Dec 17-20', ['2026-12-17', '2026-12-18']],
    ['Dec 28', ['2025-12-28']],
    // Not days
    ['11/12', null],
    ['feb 31', null],
    ['marikina 17', null],
    ['decathlon 5', null],
    ['dec 1,200', null],
    ['Dec 1-15', null],
    ['24/7 store', null],
    ['1/2 kilo', null],
  ])('%s', (text, days) => {
    expect(readDays(text, today)?.days ?? null).toEqual(days)
  })

  it('looks back over New Year', () => {
    const jan = new Date('2027-01-02T10:00:00')
    expect(readDays('Dec 30 - Jan 1', jan)?.days).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
    expect(readDays('Dec 30', jan)?.days).toEqual(['2026-12-30'])
  })

  it('dates the line, and leaves the day out of what it was', () => {
    expect(read('dec 17 grab 180')).toMatchObject({ date: '2026-12-17', description: 'Grab', amount: 180 })
    expect(read('kagabi grab 180')).toMatchObject({ date: '2026-12-17', description: 'Grab' })
    expect(read('kanina grab 180').date).toBe('2026-12-18')
  })
})
