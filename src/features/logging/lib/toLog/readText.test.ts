import { describe, expect, it } from 'vitest'

import { learnLedger } from '@/features/logging/lib/quickParse'
import { LEDGER, FIXTURE_NOW } from '@/features/logging/lib/quickParse.fixture'

import { readSpeech, readText } from './readText'

/** Made-up lines and sentences, read into what they would log. */
const ctx = {
  accounts: [
    { name: 'Cash', type: 'cash' },
    { name: 'GCash', type: 'ewallet' },
    { name: 'BPI', type: 'bank' },
    { name: 'BPI Credit', type: 'credit' },
  ],
  categories: [
    ...['Food', 'Transpo', 'Groceries', 'Bills', 'Shopping', 'Others'].map(name => ({ name, type: 'expense' })),
    { name: 'Income', type: 'inflow' },
  ],
  today: new Date('2026-12-18T10:00:00'),
}
/** "what amount account", one for each. */
const brief = (list: ReturnType<typeof readText>) =>
  list.map(e => `${e.what} ${e.amount ?? '?'}${e.account ? ` ${e.account}` : ''}`)
const line = (s: string) => brief(readText(s, 0, ctx))
const said = (s: string) => brief(readSpeech(s, ctx))

describe('one line, one thing', () => {
  it.each<[string, string]>([
    ['jeep to work - 26 (cash)', 'Jeep to work 26 Cash'],
    ['Hotel 2,450 (bpi cred)', 'Hotel 2450 BPI Credit'],
    ['7-Eleven 75 cash', '7-Eleven 75 Cash'],
    ['75 7-Eleven', '7-Eleven 75'],
    ['lrt 2 to work 25', 'Lrt 2 to work 25'],
    ['2nd floor cafe 180 via gcash', '2nd floor cafe 180 GCash'],
    ['- tubig 15', 'Tubig 15'],
    ['1. pamasahe 26', 'Pamasahe 26'],
    ['paid 500 for ana’s cake', 'Ana’s cake 500'],
    ['bought milk tea ₱120', 'Milk tea 120'],
    ['coffee and bread 150', 'Coffee and bread 150'],
    ['coffee, bread and jam 150', 'Coffee, bread and jam 150'],
    ['hotel 2,450, 3 nights', 'Hotel, 3 nights 2450'],
    ['lunch 350 with ana and ben', 'Lunch with ana and ben 350'],
    ['Dinner @ mang tonio’s: 640', 'Dinner @ mang tonio’s 640'],
    ['souvenirs', 'Souvenirs ?'],
    ['kahapon taxi 220', 'Taxi 220'],
    ['taxi 220 gcash dec 16', 'Taxi 220 GCash'],
    ['food 150', ' 150'],
    ['cat food 150', 'Cat food 150'],
    ['1/2 kilo pork 190', '1/2 kilo pork 190'],
    ['tita’s 60th bday gift - 500', 'Tita’s 60th bday gift 500'],
    ['nag-grab ako 250 gcash', 'Grab 250 GCash'],
    ['car downpayment 345,678.90 bpi', 'Car downpayment 345678.9 BPI'],
    ['lot 12,345,678.90', 'Lot 12345678.9'],
    ['nag jollibee kami 480', 'Jollibee 480'],
  ])('%s', (text, expected) => {
    expect(line(text)).toEqual([expected])
  })

  it('keeps the day it gives', () => {
    expect(readText('taxi 220 gcash dec 16', 0, ctx)[0].day).toBe('2026-12-16')
    expect(readText('kahapon taxi 220', 0, ctx)[0].day).toBe('2026-12-17')
    expect(readText('taxi 220', 0, ctx)[0].day).toBeNull()
  })

  it('keeps a transfer whole', () => {
    expect(readText('1,000 from bpi to gcash 15 fee', 4, ctx)).toEqual([
      expect.objectContaining({
        key: '4.0',
        type: 'transfer',
        amount: 1000,
        account: 'BPI',
        toAccount: 'GCash',
        fee: 15,
      }),
    ])
  })

  it('leaves two amounts for the person to choose from', () => {
    const [e] = readText('dinner 500 600', 0, ctx)
    expect([e.amount, e.amounts, e.what]).toEqual([null, [500, 600], 'Dinner'])
    // The account after them does not make the second a thing of its own.
    expect(readText('dinner 500 600 cash', 0, ctx).map(t => [t.amounts, t.account])).toEqual([[[500, 600], 'Cash']])
  })

  it('says which account it could not place', () => {
    const [e] = readText('hotel 2,450 (bpi cred)', 0, { ...ctx, accounts: [{ name: 'BPI Savings', type: 'bank' }] })
    expect([e.account, e.unknownAccount, e.what]).toEqual([null, 'bpi cred', 'Hotel'])
  })
})

describe('one line, several things', () => {
  it.each<[string, string[]]>([
    ['grab 250, kape 180, gcash', ['Grab 250 GCash', 'Kape 180 GCash']],
    ['grab 250 tapos kape 180', ['Grab 250', 'Kape 180']],
    ['jeep 13 kape 45', ['Jeep 13', 'Kape 45']],
    ['13 jeep 45 kape', ['Jeep 13', 'Kape 45']],
    ['breakfast 95 / lunch 140; dinner 210', ['Breakfast 95', 'Lunch 140', 'Dinner 210']],
    ['taxi 180 cash, hotel 1,200 bpi cc', ['Taxi 180 Cash', 'Hotel 1200 BPI Credit']],
    ['gcash: load 100, water bill 340', ['Load 100 GCash', 'Water bill 340 GCash']],
    ['dinner 500 tip 50', ['Dinner 500', 'Tip 50']],
  ])('%s', (text, expected) => {
    expect(line(text)).toEqual(expected)
  })
})

describe('something said', () => {
  it.each<[string, string[]]>([
    ['Grab 250, kape 180, GCash.', ['Grab 250 GCash', 'Kape 180 GCash']],
    ['Grab two fifty, kape one eighty, G-Cash', ['Grab 250 GCash', 'Kape 180 GCash']],
    ['I spent 250 on grab and 180 on coffee using GCash', ['Grab 250 GCash', 'Coffee 180 GCash']],
    ['jeep trese tapos taho bente cash', ['Jeep 13 Cash', 'Taho 20 Cash']],
    ['nagbayad ako ng kuryente dalawang libo sa BPI', ['Kuryente 2000 BPI']],
    ['Kahapon, lunch 145. Kape 90.', ['Lunch 145', 'Kape 90']],
    ['lunch', ['Lunch ?']],
  ])('%s', (text, expected) => {
    expect(said(text)).toEqual(expected)
  })

  it('takes a day at the start for all of them', () => {
    expect(readSpeech('Kahapon, lunch 145. Kape 90.', ctx).map(e => e.day)).toEqual(['2026-12-17', '2026-12-17'])
  })

  it('does not put a trailing account over one the ledger knows', () => {
    const know = { ...ctx, knowledge: learnLedger(LEDGER, { now: FIXTURE_NOW }) }
    const list = readSpeech('grab 180, taho 20 cash', know)
    expect(list.map(e => e.account)).toEqual(['GCash', 'Cash'])
    // Said about all of them, it is about all of them.
    expect(readSpeech('grab 180, taho 20, cash', know).map(e => e.account)).toEqual(['Cash', 'Cash'])
  })

  it('hears nothing in nothing', () => {
    expect(said('')).toEqual([])
    expect(said('...')).toEqual([])
  })
})
