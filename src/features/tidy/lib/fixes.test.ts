import { describe, expect, it } from 'vitest'

import { changesFor, findFixes, MOST_AT_ONCE } from './fixes'

import type { TidyInput } from './fixes'
import type { Category, Transaction } from '@/types'

let id = 0
const tx = (description: string, category: string | null, more: Partial<Transaction> = {}): Transaction => ({
  id: ++id,
  type: 'expense',
  amount: 200,
  date: new Date(Date.UTC(2026, 0, 1) + id * 864e5).toISOString(),
  description,
  category,
  account: 'Cash',
  ...more,
})
const many = (n: number, description: string, category: string | null, more: Partial<Transaction> = {}) =>
  Array.from({ length: n }, () => tx(description, category, more))
const cats = ['Food', 'Transpo', 'Shopping', 'Bills', 'Personal', 'Others'].map((name, i) => ({
  id: i + 1,
  name,
  type: 'expense',
})) as Category[]
const find = (transactions: Transaction[], more: Partial<TidyInput> = {}) =>
  findFixes({ transactions, categories: cats, ...more }).fixes

describe('a category that is probably wrong', () => {
  it('offers the odd one the category the name usually has', () => {
    const odd = tx('Jollibee', 'Shopping')
    const [fix, ...rest] = find([...many(5, 'Jollibee', 'Food'), odd, ...many(5, 'Jollibee ', 'Food')])
    expect(rest).toEqual([])
    expect(fix).toMatchObject({ kind: 'category', name: 'Jollibee', to: 'Food', from: ['Shopping'], usual: 10 })
    expect(fix.rows).toEqual([odd])
    expect(fix.clear).toBe(true)
  })

  it('takes Others and no category for no answer', () => {
    const [fix] = find([...many(4, 'Grab', 'Transpo'), tx('Grab', 'Others'), tx('Grab', null)])
    expect(fix).toMatchObject({ to: 'Transpo', clear: true })
    expect(fix.from.sort()).toEqual(['', 'Others'])
    expect(fix.rows).toHaveLength(2)
  })

  it('leaves a name filed two ways on purpose', () => {
    expect(find([...many(20, 'Grab', 'Transpo'), ...many(3, 'Grab', 'Food')])).toEqual([])
    expect(find([...many(3, 'Load', 'Bills'), ...many(3, 'Load', 'Transpo')])).toEqual([])
  })

  it('leaves a new habit: the last two are filed the new way', () => {
    expect(find([...many(10, 'SM', 'Shopping'), ...many(2, 'SM', 'Food')])).toEqual([])
  })

  it('does not tick a last one that may be the first of a new habit', () => {
    const [fix] = find([...many(10, 'SM', 'Shopping'), tx('SM', 'Food')])
    expect(fix.clear).toBe(false)
  })

  it('does not tick one that cost something else entirely', () => {
    const [fix] = find([
      ...many(5, 'Grab', 'Transpo'),
      tx('Grab', 'Food', { amount: 1900 }),
      ...many(5, 'Grab', 'Transpo'),
    ])
    expect(fix.clear).toBe(false)
  })

  it('does not tick a name that is mostly in Others', () => {
    const [fix] = find([...many(6, 'Milk tea', 'Others'), ...many(3, 'Milk tea', 'Food')])
    expect(fix).toMatchObject({ to: 'Food', clear: false })
  })

  it('needs more than one entry to go by', () => {
    expect(find([tx('Dentist', 'Personal'), tx('Dentist', 'Others')])).toEqual([])
  })

  it('keeps expenses and income apart', () => {
    expect(find([...many(8, 'Grab', 'Transpo'), tx('Grab', 'Others', { type: 'inflow' })])).toEqual([])
  })

  it('files nothing under a category that is gone', () => {
    expect(find([...many(8, 'Vet', 'Pets'), tx('Vet', 'Others')])).toEqual([])
  })

  it('never questions a split, a trip, a refund, a transfer, a plan or a balance adjustment', () => {
    const usual = many(9, 'Jollibee', 'Food')
    const mid = usual[4].date
    expect(
      find([
        ...usual,
        tx('Jollibee', 'Personal', { splitId: 's', date: mid }),
        tx('Jollibee', 'Shopping', { tags: ['baguio'], date: mid }),
        tx('Jollibee', 'Others', { refundOf: 'x', amount: -200 }),
        tx('Jollibee', null, { type: 'transfer' }),
        tx('Jollibee', 'Others', { installmentId: 'p' }),
        tx('Jollibee (1/3)', 'Others'),
        tx('Jollibee', 'Others', { adjust: 'correction' }),
      ]),
    ).toEqual([])
  })

  it('leaves what a bill or a template files somewhere else', () => {
    const rows = [...many(8, 'Gym', 'Personal'), tx('Gym', 'Others')]
    expect(find(rows, { recurring: [{ name: 'Gym', type: 'expense', category: 'Bills' }] })).toEqual([])
    expect(find(rows, { recurring: [{ name: 'Gym', type: 'expense', category: 'Personal' }] })).toHaveLength(1)
    expect(find(rows, { templates: [{ name: 'gym', type: 'expense', category: 'Others' }] })).toEqual([])
  })
})

describe('a category guessed from part of a name', () => {
  const lunches = ['Lunch', 'Lunch at work', 'Lunch out', 'Office lunch', 'Lunch box'].map(n => tx(n, 'Food'))

  it('is offered, and never ticked', () => {
    const [fix] = find([...lunches, tx('Team lunch', 'Others')])
    expect(fix).toMatchObject({ name: 'Team lunch', to: 'Food', word: 'lunch', clear: false })
  })

  it('says nothing when two words disagree', () => {
    const parking = ['Parking', 'Mall parking', 'Parking fee', 'Street parking'].map(n => tx(n, 'Transpo'))
    expect(find([...lunches, ...parking, tx('Lunch parking', 'Others')])).toEqual([])
  })
})

describe('a name spelled two ways', () => {
  it('offers the spelling used most', () => {
    const [fix] = find([...many(6, 'Grab', 'Transpo'), ...many(2, 'GRAB', 'Transpo'), tx('grab', 'Transpo')])
    expect(fix).toMatchObject({ kind: 'name', to: 'Grab', usual: 6, clear: true })
    expect(fix.from).toEqual(['GRAB', 'grab'])
    expect(fix.rows).toHaveLength(3)
  })

  it('does not tick two spellings that are as common as each other', () => {
    const [fix] = find([...many(6, 'Grab', 'Transpo'), ...many(5, 'GRAB', 'Transpo')])
    expect(fix.clear).toBe(false)
  })

  it('finds a typo, and ticks a double letter missed', () => {
    const [fix] = find([...many(9, 'Jollibee', 'Food'), tx('Jolibee', 'Food')])
    expect(fix).toMatchObject({ kind: 'name', to: 'Jollibee', from: ['Jolibee'], clear: true })
    const [maybe] = find([...many(9, 'Spotify', 'Bills'), tx('Spotfy', 'Bills')])
    expect(maybe).toMatchObject({ to: 'Spotify', clear: false })
  })

  it('files a typo with the name it stands for, so one entry gets both', () => {
    const odd = tx('Jolibee', 'Others')
    const fixes = find([...many(9, 'Jollibee', 'Food'), odd])
    expect(fixes.map(f => [f.kind, f.to])).toEqual([
      ['category', 'Food'],
      ['name', 'Jollibee'],
    ])
    expect(changesFor(fixes, () => true)).toEqual([{ id: odd.id, category: 'Food', description: 'Jollibee' }])
  })

  it('leaves two names that are both common, or filed apart', () => {
    expect(find([...many(9, 'Marielle', 'Food'), ...many(4, 'Mariele', 'Food')])).toEqual([])
    expect(find([...many(9, 'Jollibee', 'Food'), tx('Jolibee', 'Shopping')])).toEqual([])
  })

  it('leaves names that differ by a number', () => {
    expect(find([...many(9, 'Tuition 2025', 'Bills'), tx('Tuition 2026', 'Bills')])).toEqual([])
  })

  it('goes by how a bill is spelled, since the bill will go on using it', () => {
    const rows = [...many(6, 'NETFLIX', 'Bills'), ...many(3, 'Netflix', 'Bills')]
    const [fix] = find(rows, { recurring: [{ name: 'Netflix', type: 'expense', category: 'Bills' }] })
    expect(fix).toMatchObject({ to: 'Netflix', from: ['NETFLIX'], clear: false })
    const both = [
      { name: 'Netflix', type: 'expense', category: 'Bills' },
      { name: 'NETFLIX', type: 'expense', category: 'Bills' },
    ]
    expect(find(rows, { recurring: both })).toEqual([])
    const typo = [...many(9, 'Jollibee', 'Food'), tx('Jolibee', 'Food')]
    expect(find(typo, { templates: [{ name: 'Jolibee', type: 'expense', category: 'Food' }] })).toEqual([])
  })
})

describe('what was left', () => {
  it('does not come back, whatever is logged after', () => {
    const rows = [...many(5, 'Grab', 'Transpo'), tx('Grab', 'Food'), ...many(5, 'Grab', 'Transpo')]
    const [fix] = find(rows)
    expect(find([...rows, ...many(1, 'Grab', 'Food')], { left: fix.leave })).toEqual([])
    // Another category is another question.
    expect(find([...rows, tx('Grab', 'Others')], { left: fix.leave })).toHaveLength(1)
  })

  it('holds for a spelling and a typo', () => {
    const rows = [...many(9, 'Jollibee', 'Food'), tx('JOLLIBEE', 'Food'), tx('Jolibee', 'Food')]
    const [fix] = find(rows)
    expect(fix.from).toEqual(['JOLLIBEE', 'Jolibee'])
    expect(find(rows, { left: fix.leave })).toEqual([])
  })
})

describe('a long ledger', () => {
  it('lists only so many, the surest first', () => {
    const rows = Array.from({ length: 60 }, (_, i) => {
      const name = `Shop ${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`
      return [...many(4, name, 'Food'), tx(name, 'Others')]
    }).flat()
    const { fixes, more } = findFixes({ transactions: rows, categories: cats })
    expect(fixes).toHaveLength(MOST_AT_ONCE)
    expect(more).toBe(60 - MOST_AT_ONCE)
  })

  it('is quick on 5,000 entries', () => {
    const rows = Array.from({ length: 5000 }, (_, i) =>
      tx(`Merchant ${String.fromCharCode(97 + (i % 26))}${(i * 7919) % 1500} branch`, i % 9 ? 'Food' : 'Others'),
    )
    const from = performance.now()
    findFixes({ transactions: rows, categories: cats })
    expect(performance.now() - from).toBeLessThan(1000)
  })

  it('has nothing to say about an empty one', () => {
    expect(findFixes({ transactions: [], categories: [] })).toEqual({ fixes: [], more: 0 })
  })
})
