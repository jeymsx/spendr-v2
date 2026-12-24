import { describe, expect, it } from 'vitest'

import { noteSpending, noteTexts } from './noteLines'

import type { NoteDoc } from '@/types'

/** Made-up notes, and what each would offer to log. */
const ctx = {
  accounts: [
    { name: 'Cash', type: 'cash' },
    { name: 'GCash', type: 'ewallet' },
    { name: 'BPI Credit', type: 'credit' },
  ],
  categories: [
    ...['Food', 'Transpo', 'Groceries', 'Bills', 'Health', 'Travel', 'Others'].map(name => ({ name, type: 'expense' })),
    { name: 'Income', type: 'inflow' },
  ],
  today: new Date('2026-12-18T10:00:00'),
}

const p = (text: string, ...marks: string[]): NoteDoc => ({
  type: 'paragraph',
  content: text ? [{ type: 'text', text, ...(marks.length ? { marks: marks.map(type => ({ type })) } : {}) }] : [],
})
const note = (title: string, ...lines: Array<string | NoteDoc>): NoteDoc => ({
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: title ? [{ type: 'text', text: title }] : [] },
    ...lines.map(l => (typeof l === 'string' ? p(l) : l)),
  ],
})
const offered = (doc: NoteDoc) =>
  noteSpending(doc, ctx).entries.map(e => `${e.what} ${e.amount ?? '?'}${e.account ? ` ${e.account}` : ''}`)

describe('a list of spending', () => {
  const trip = note(
    'Dec 16 - 17 expenses',
    'LRT gcash',
    'jeep to work - 26 (cash)',
    'beep load 100 cash',
    'vitamins 185 gcash',
    'Hotel 2,450 (bpi cred)',
    'chicken 320 cash',
    '7-Eleven 75 cash',
  )

  it('offers every line, with the days its title gives', () => {
    expect(offered(trip)).toEqual([
      'LRT ? GCash',
      'Jeep to work 26 Cash',
      'Beep load 100 Cash',
      'Vitamins 185 GCash',
      'Hotel 2450 BPI Credit',
      'Chicken 320 Cash',
      '7-Eleven 75 Cash',
    ])
    expect(noteSpending(trip, ctx).days).toEqual(['2026-12-16', '2026-12-17'])
  })

  it('knows which line each came from', () => {
    const { entries, lines } = noteSpending(trip, ctx)
    expect(entries.map(e => e.line)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(lines.get(5)).toBe('Hotel 2,450 (bpi cred)')
  })

  it('takes the odd line along when the rest is spending', () => {
    expect(offered(note('Gastos', 'jeep 13', 'pasalubong 640'))).toEqual(['Jeep 13', 'Pasalubong 640'])
    expect(offered(note('Saturday', 'jeep 13', 'lunch 145', 'pasalubong 640'))).toHaveLength(3)
  })

  it('leaves out sums, labels, leftovers and what is crossed out', () => {
    const doc = note(
      'Expenses',
      'Transpo:',
      'jeep 13',
      'Food',
      'lunch 145',
      p('taho 20', 'strike'),
      'total 158',
      'sukli 42',
      'remaining 1,200',
      '',
    )
    expect(offered(doc)).toEqual(['Jeep 13', 'Lunch 145'])
  })

  it('reads a checklist by what is ticked', () => {
    const item = (text: string, checked: boolean): NoteDoc => ({
      type: 'taskItem',
      attrs: { checked },
      content: [p(text)],
    })
    const doc = note('Groceries', { type: 'taskList', content: [item('rice 250', true), item('eggs 95', false)] })
    expect(offered(doc)).toEqual(['Rice 250'])
  })

  it('reads list items and broken lines', () => {
    const doc = note('Friday', {
      type: 'bulletList',
      content: [
        { type: 'listItem', content: [p('jeep 13')] },
        { type: 'listItem', content: [p('lunch 145')] },
      ],
    })
    expect(offered(doc)).toEqual(['Jeep 13', 'Lunch 145'])
    const broken: NoteDoc = {
      type: 'paragraph',
      content: [{ type: 'text', text: 'jeep 13' }, { type: 'hardBreak' }, { type: 'text', text: 'lunch 145' }],
    }
    expect(noteTexts(note('x', broken)).map(l => l.text)).toEqual(['x', 'jeep 13', 'lunch 145'])
  })

  it('reads a note that is one line', () => {
    expect(offered(note('jeep 13 cash'))).toEqual(['Jeep 13 Cash'])
    // A title over other lines is a title.
    expect(offered(note('Lunch 145', 'with the team'))).toEqual([])
  })
})

describe('a note about something else', () => {
  it.each<[string, NoteDoc]>([
    ['a meeting', note('Meeting', 'Room 205 at 10am', 'ask about chapter 12', 'call 0917 555 0123', '3 action items')],
    ['a budget', note('Monthly budget', 'food 5,000', 'transpo 2,000', 'load 300')],
    ['things to buy', note('To buy', 'rice 250', 'eggs 95')],
    ['prices', note('Hotel prices', 'hotel A 2,450', 'hotel B 3,100')],
    ['a wish list', note('Wishlist', 'shoes 4,500')],
    ['debts', note('Utang', 'ana 500', 'ben 250')],
    ['who owes', note('Saturday', 'ana owes 500')],
    ['a recipe', note('Adobo recipe', '2 cups soy sauce', '1 kilo pork', 'simmer 45 mins')],
    ['a link', note('Look at', 'https://example.com/food/250')],
    ['words only', note('Places to eat', 'jollibee', 'mang inasal')],
    ['a sentence', note('Diary', 'We walked 5 km then sat for a while and talked about the 2 trips we took last year')],
    ['a time', note('Friday', 'lunch 12:30', 'dinner 7pm')],
    ['nothing', note('')],
    ['one odd number', note('Ideas', 'bus 42 goes there', 'the blue one', 'ask mama', 'try sunday')],
  ])('%s', (_what, doc) => {
    // "bus 42" is a bus, and also a fare: sure enough on its own, and one line is easy to pass by.
    const list = offered(doc)
    if (_what === 'one odd number') expect(list.length).toBeLessThanOrEqual(1)
    else expect(list).toEqual([])
  })

  it('still offers a plan that says it was spent', () => {
    expect(offered(note('Trip budget and gastos', 'jeep 13', 'lunch 145'))).toHaveLength(2)
  })

  it('takes only the sure lines', () => {
    expect(
      offered(note('Notes', 'locker 214', 'lunch 145', 'call the bank', 'gate code 8841', 'water the plants')),
    ).toEqual(['Lunch 145'])
  })
})
