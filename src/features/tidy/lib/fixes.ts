import { learnLedger } from '@/features/logging/lib/quickParse'
import { norm } from '@/features/logging/lib/quickParse/text'
import { isInstallmentRow } from '@/features/transactions/lib/installments'
import { canRecategorize } from '@/features/transactions/lib/shared'

import { lettersOf, misspells, spellingOf, wordsOf } from './names'

import type { Slip } from './names'
import type { Category, Recurring, Template, Transaction } from '@/types'

/**
 * What in the ledger probably has the wrong category or the wrong name.
 *
 * Worked out from the person's own entries and nothing else: "Jollibee" is
 * Food here because it is Food thirty times over, not because Spendr says so.
 *
 * ── A wrong suggestion costs more than a missed one ──
 *
 * So a name has to have a clear majority before the odd one out is mentioned,
 * two or three of the same "mistake" are taken for a habit (Grab for a ride
 * and Grab for lunch), and what was filed on purpose is never questioned: a
 * split's parts, a trip's entries, a bill's own category. Only a clear case
 * comes ticked. The rest are listed and left for the person to tick.
 *
 * ── What is never touched ──
 *
 * Transfers, refunds, settlements, balance adjustments and what the app files
 * for itself (canRecategorize), and the months of an installment plan, which
 * are told apart by their names. Only a category or a description ever
 * changes here: no amount, date, account or balance.
 */

export interface Fix {
  /** Names it for as long as the ledger says the same thing. */
  id: string
  kind: 'category' | 'name'
  /** The name, spelled as it mostly is. */
  name: string
  type: 'expense' | 'inflow'
  /** What the entries become: a category, or a spelling. */
  to: string
  /** What they are now, the most common first. '' is no category. */
  from: string[]
  /** Newest first. */
  rows: Transaction[]
  /** How many are right already. */
  usual: number
  /** For a category guessed from part of the name: the part. */
  word?: string
  /** Sure enough to come ticked. */
  clear: boolean
  /** What "Leave these" remembers, so they are not offered again. */
  leave: string[]
}

export interface Tidy {
  fixes: Fix[]
  /** Found, and not listed yet: they come up once some of these are dealt with. */
  more: number
}

export interface TidyInput {
  transactions: Transaction[]
  categories: Category[]
  recurring?: Pick<Recurring, 'name' | 'type' | 'category'>[]
  templates?: Pick<Template, 'name' | 'type' | 'category' | 'description'>[]
  /** What was left alone before (tidyLeft.ts). */
  left?: Iterable<string>
}

/** As many as a person will read. What is not shown is never ticked. */
export const MOST_AT_ONCE = 40

const CATCH_ALL = 'Others'
const isLoose = (category: string | null | undefined) => !category || category === CATCH_ALL

const share = (part: number, whole: number) => (whole ? part / whole : 0)
const add = <K>(map: Map<K, number>, key: K, n = 1) => map.set(key, (map.get(key) ?? 0) + n)
const byCount = <K>(map: Map<K, number>) => [...map].sort((a, b) => b[1] - a[1])
const newest = (a: Transaction, b: Transaction) => String(b.date).localeCompare(String(a.date))

/** Every entry of one name, however it is spelled. */
interface Named {
  key: string
  rows: Transaction[]
  /** Each spelling, and how many have it. */
  spellings: Map<string, number>
}

function named(rows: Transaction[]): Map<string, Named> {
  const out = new Map<string, Named>()
  // Most names repeat, so each is read once.
  const keys = new Map<string, string>()
  for (const t of rows) {
    const spelling = spellingOf(t.description)
    if (!spelling) continue
    let key = keys.get(spelling)
    if (key === undefined) keys.set(spelling, (key = lettersOf(spelling)))
    let of = out.get(key)
    if (!of) out.set(key, (of = { key, rows: [], spellings: new Map() }))
    of.rows.push(t)
    add(of.spellings, spelling)
  }
  return out
}

/** The category most of these are filed under, Others and none aside. */
function usualCategory(rows: Transaction[]): string | null {
  const counts = new Map<string, number>()
  for (const t of rows) if (!isLoose(t.category)) add(counts, t.category!)
  return byCount(counts)[0]?.[0] ?? null
}

/** The names bills and templates will go on using: theirs is the right spelling. */
function namesInUse({ recurring = [], templates = [] }: TidyInput): Set<string> {
  return new Set([...recurring.map(r => r.name), ...templates.flatMap(t => [t.name, t.description])].map(spellingOf))
}

// ── Names ───────────────────────────────────────────────────────────────────

interface Typo {
  of: Named
  slip: Slip
}

/** The rare names that are another one with a letter wrong, by the name's key. */
function typos(names: Map<string, Named>, inUse: Set<string>): Map<string, Typo> {
  // Read once: a long ledger compares a thousand names with two hundred.
  const common = [...names.values()]
    .filter(n => n.rows.length >= 4)
    .map(of => ({ of, words: wordsOf(byCount(of.spellings)[0][0]), usual: usualCategory(of.rows) }))
  const out = new Map<string, Typo>()
  for (const rare of names.values()) {
    if (rare.rows.length > 2 || [...rare.spellings.keys()].some(s => inUse.has(s))) continue
    const spelled = wordsOf([...rare.spellings.keys()][0])
    const found = common.flatMap(({ of, words, usual }) => {
      if (of.rows.length < rare.rows.length * 4 || Math.abs(of.key.length - rare.key.length) > 1) return []
      const slip = misspells(spelled, words)
      if (!slip) return []
      // Filed as something else, it is something else.
      return rare.rows.every(t => isLoose(t.category) || t.category === usual) ? [{ of, slip }] : []
    })
    // Close to two names, it could be either.
    if (found.length === 1) out.set(rare.key, found[0])
  }
  return out
}

function nameFixes(names: Map<string, Named>, wrong: Map<string, Typo>, inUse: Set<string>, left: Set<string>): Fix[] {
  const typosOf = new Map<string, Array<{ rare: Named; slip: Slip }>>()
  for (const [key, { of, slip }] of wrong) {
    const list = typosOf.get(of.key) ?? []
    list.push({ rare: names.get(key)!, slip })
    typosOf.set(of.key, list)
  }

  const out: Fix[] = []
  for (const n of names.values()) {
    const near = typosOf.get(n.key) ?? []
    if (n.spellings.size < 2 && !near.length) continue
    const kept = [...n.spellings.keys()].filter(s => inUse.has(s))
    // Two bills, two spellings: whichever is chosen, one of them would bring the other back.
    if (kept.length > 1) continue
    const ranked = byCount(n.spellings)
    const to = kept[0] ?? ranked[0][0]
    const usual = n.spellings.get(to)!
    const leave: string[] = []
    const from = new Set<string>()
    let clear = true

    const same = `name|${n.key}`
    if (n.spellings.size > 1 && n.rows.length > 2 && !left.has(same)) {
      leave.push(same)
      for (const [s, count] of ranked)
        if (s !== to) {
          from.add(s)
          // As common as each other, it is a choice and not a slip.
          if (usual < count * 2) clear = false
        }
    }
    for (const { rare, slip } of near) {
      const pair = `name|${rare.key}>${n.key}`
      if (left.has(pair)) continue
      leave.push(pair)
      for (const s of rare.spellings.keys()) from.add(s)
      if (slip !== 'thumb' || n.rows.length < rare.rows.length * 8) clear = false
    }
    if (!from.size) continue

    const rows = [...n.rows, ...near.flatMap(x => x.rare.rows)]
      .filter(t => from.has(spellingOf(t.description)))
      .sort(newest)
    out.push({
      id: `name|${n.key}`,
      kind: 'name',
      name: to,
      type: n.rows[0].type as Fix['type'],
      to,
      from: [...from],
      rows,
      usual,
      clear,
      leave,
    })
  }
  return out
}

// ── Categories ──────────────────────────────────────────────────────────────

/** Whether an entry went where it is for a reason of its own. */
const isOnPurpose = (t: Transaction) => !!t.splitId || !!t.tags?.length

/** Within what the name usually costs, give or take a quarter. A ₱250 Grab among rides is a ride; ₱1,900 may be lunch for ten. */
function costsTheSame(rows: Transaction[], usual: Transaction[]) {
  const amounts = usual.map(t => t.amount)
  const least = Math.min(...amounts) * 0.75
  const most = Math.max(...amounts) * 1.25
  return rows.every(t => t.amount >= least && t.amount <= most)
}

/** What bills and templates of a name are filed under, by type and name. */
function filedBy({ recurring = [], templates = [] }: TidyInput): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>()
  const put = (type: string | undefined, name: unknown, category: string | null | undefined) => {
    const spelling = spellingOf(name)
    if (!spelling || !category) return
    const key = `${type === 'inflow' ? 'inflow' : 'expense'}|${lettersOf(spelling)}`
    out.set(key, (out.get(key) ?? new Set()).add(category))
  }
  for (const r of recurring) put(r.type, r.name, r.category)
  for (const t of templates) put(t.type, t.description || t.name, t.category)
  return out
}

function categoryFixes(
  names: Map<string, Named>,
  wrong: Map<string, Typo>,
  input: TidyInput,
  left: Set<string>,
): Fix[] {
  const exists = new Set(input.categories.map(c => `${c.type}|${c.name}`))
  const bills = filedBy(input)
  const out: Fix[] = []
  /** Entries no name of their own could place. */
  const lost: Array<{ n: Named; type: Fix['type']; rows: Transaction[] }> = []

  // A misspelling is filed with the name it stands for.
  const groups = new Map<string, Named & { all: Transaction[] }>()
  for (const n of names.values()) {
    const main = wrong.get(n.key)?.of ?? n
    const g = groups.get(main.key) ?? { ...main, all: [] }
    g.all.push(...n.rows)
    groups.set(main.key, g)
  }

  for (const g of groups.values()) {
    for (const type of ['expense', 'inflow'] as const) {
      const rows = g.all.filter(t => t.type === type)
      if (!rows.length) continue
      const loose = rows.filter(t => isLoose(t.category) && !isOnPurpose(t))
      const filed = rows.filter(t => !isLoose(t.category) && !isOnPurpose(t))
      const counts = new Map<string, number>()
      for (const t of filed) add(counts, t.category!)
      const [to, usual] = byCount(counts)[0] ?? ['', 0]
      const most = share(usual, filed.length)
      if (!to) {
        if (loose.length) lost.push({ n: g, type, rows: loose })
        continue
      }
      const bill = bills.get(`${type}|${g.key}`)
      if (usual < 2 || most < 0.75 || !exists.has(`${type}|${to}`) || (bill && !(bill.size === 1 && bill.has(to))))
        continue

      const right = filed.filter(t => t.category === to)
      const lastRight = right.reduce((d, t) => (String(t.date) > d ? String(t.date) : d), '')
      const mark = (from: string) => `category|${type}|${g.key}|${from}>${to}`
      const odd: Transaction[] = []
      const leave: string[] = []
      let clear = true

      const looseLeft = loose.filter(t => !left.has(mark(t.category ?? '')))
      if (looseLeft.length) {
        odd.push(...looseLeft)
        for (const from of new Set(looseLeft.map(t => t.category ?? ''))) leave.push(mark(from))
        // Mostly in Others, it may be where the person wants it.
        if (usual < 3 || most < 0.85 || looseLeft.length > usual) clear = false
      }
      for (const [from, count] of counts) {
        if (from === to || left.has(mark(from))) continue
        const these = filed.filter(t => t.category === from)
        const later = these.every(t => String(t.date) > lastRight)
        // More than two is a habit, and two in a row at the end is a new one.
        if (count > 2 || usual < count * 4 || (later && count > 1)) continue
        odd.push(...these)
        leave.push(mark(from))
        if (later || usual < count * 8 || most < 0.85 || !costsTheSame(these, right)) clear = false
      }
      if (!odd.length) continue
      out.push(categoryFix(g, type, to, odd, usual, clear, leave))
    }
  }

  if (lost.length) out.push(...fromPartOfTheName(lost, names, exists, bills, left))
  return out
}

function categoryFix(
  n: Named,
  type: Fix['type'],
  to: string,
  rows: Transaction[],
  usual: number,
  clear: boolean,
  leave: string[],
  word?: string,
): Fix {
  const from = new Map<string, number>()
  for (const t of rows) add(from, t.category ?? '')
  return {
    id: `category|${type}|${n.key}`,
    kind: 'category',
    name: byCount(n.spellings)[0][0],
    type,
    to,
    from: byCount(from).map(([c]) => c),
    rows: [...rows].sort(newest),
    usual,
    clear,
    leave,
    ...(word ? { word } : {}),
  }
}

/**
 * "Team lunch" in Others, where every other lunch is Food. What quick log has
 * learned knows this (learnLedger); it is held to more here, since it guesses
 * for something already filed. Never ticked: a word is not a name.
 */
function fromPartOfTheName(
  lost: Array<{ n: Named; type: Fix['type']; rows: Transaction[] }>,
  names: Map<string, Named>,
  exists: Set<string>,
  bills: Map<string, Set<string>>,
  left: Set<string>,
): Fix[] {
  const teach = [...names.values()].flatMap(n => n.rows.filter(t => !isLoose(t.category) && !isOnPurpose(t)))
  const out: Fix[] = []
  for (const type of ['expense', 'inflow'] as const) {
    const mine = lost.filter(l => l.type === type && !bills.has(`${type}|${l.n.key}`))
    if (!mine.length) continue
    const know = learnLedger(
      teach.filter(t => t.type === type),
      { minRowsForWord: 4, categoryLead: 4 },
    )
    const seen = (key: string) => know.amount[key]?.n ?? 0
    for (const { n, rows } of mine) {
      const words = norm([...n.spellings.keys()][0]).split(' ')
      const hits = [...words.slice(1).map((w, i) => `${words[i]} ${w}`), ...words].filter(k => seen(k) >= 4)
      const to = new Set(hits.map(k => know.category[k]))
      // Two words that disagree, or one that is filed both ways, say nothing.
      const [category] = to
      if (to.size !== 1 || !category || !exists.has(`${type}|${category}`)) continue
      const mark = (from: string) => `category|${type}|${n.key}|${from}>${category}`
      const odd = rows.filter(t => !left.has(mark(t.category ?? '')))
      if (!odd.length) continue
      const leave = [...new Set(odd.map(t => mark(t.category ?? '')))]
      out.push(categoryFix(n, type, category, odd, seen(hits[0]), false, leave, hits[0]))
    }
  }
  return out
}

// ── Together ────────────────────────────────────────────────────────────────

/** Sure ones first, then the most entries, then the most recent. */
const order = (a: Fix, b: Fix) =>
  Number(b.clear) - Number(a.clear) || b.rows.length - a.rows.length || newest(a.rows[0], b.rows[0])

export function findFixes(input: TidyInput): Tidy {
  const left = new Set(input.left ?? [])
  const inUse = namesInUse(input)
  const names = named(input.transactions.filter(t => t.id != null && canRecategorize(t) && !isInstallmentRow(t)))
  const wrong = typos(names, inUse)
  const found = [
    ...categoryFixes(names, wrong, input, left).sort(order),
    ...nameFixes(names, wrong, inUse, left).sort(order),
  ]
  /* The surest of both kinds first when there are too many to list, then back
     into the order they are read in. */
  const listed = new Set([...found].sort(order).slice(0, MOST_AT_ONCE))
  return { fixes: found.filter(f => listed.has(f)), more: found.length - listed.size }
}

/** What to write for these fixes: one change an entry, though its name and its category may both be wrong. */
export interface Change {
  id: number
  category?: string
  description?: string
}

export function changesFor(fixes: Fix[], picked: (fix: Fix, id: number) => boolean): Change[] {
  const out = new Map<number, Change>()
  for (const fix of fixes)
    for (const t of fix.rows)
      if (picked(fix, t.id!)) {
        const change = out.get(t.id!) ?? { id: t.id! }
        out.set(t.id!, { ...change, ...(fix.kind === 'category' ? { category: fix.to } : { description: fix.to }) })
      }
  return [...out.values()]
}
