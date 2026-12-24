import Dexie, { liveQuery } from 'dexie'

import db from './db'

import type { SpendrDB } from './db'
import type { Table } from 'dexie'

/**
 * The ledger, in hand.
 *
 * Every page asked the database for its tables as it opened, and drew itself
 * with nothing in them until the answer came a few milliseconds later: a grey
 * skeleton, or the words for an empty list, and then the page jumped to its
 * real height. Twenty cards on one screen each asked for the accounts again.
 *
 * So the tables are read once, before the first screen, and kept. A live query
 * a table keeps them true: it answers again whenever anything in the table is
 * written, from this tab, another one, or a sync. shared/hooks/useTable.ts is
 * how a component reads them.
 *
 * The rows are shared by everything that reads them, so nothing may change one
 * in place. On a dev server they are frozen, so that throws rather than
 * showing up later as a figure that is quietly wrong.
 */

export type TableName = {
  [K in keyof SpendrDB]: SpendrDB[K] extends Table<infer _Row, number> | Table<infer _Row, string> ? K : never
}[keyof SpendrDB]
export type RowOf<K extends TableName> = SpendrDB[K] extends Table<infer R, number> | Table<infer R, string> ? R : never

/** What the first screen may need, whichever one it is. */
const FIRST: TableName[] = [
  'accounts',
  'balances',
  'categories',
  'meta',
  'transactions',
  'recurring',
  'goals',
  'debts',
  'templates',
  'wishes',
  'trips',
  'badges',
  'challenges',
  'notifications',
]
/** Read at the same time, and not waited for: notes can be long. */
const ALSO: TableName[] = ['notes', 'note_folders', 'trash']

const rows = new Map<TableName, unknown[]>()
const keeping = new Set<TableName>()
const listeners = new Map<TableName, Set<() => void>>()
/** Written to since it was last read: what is held is a moment behind. */
const behind = new Set<TableName>()

function tell(name: TableName) {
  for (const fn of listeners.get(name) ?? []) fn()
}

const freeze = import.meta.env.DEV
  ? (list: unknown[]) => {
      for (const row of list) if (row && typeof row === 'object') Object.freeze(row)
      return Object.freeze(list) as unknown[]
    }
  : (list: unknown[]) => list

function keep(name: TableName): Promise<void> {
  if (keeping.has(name)) return Promise.resolve()
  keeping.add(name)
  return new Promise(done => {
    liveQuery(() => (db[name] as Table).toArray()).subscribe({
      next: list => {
        rows.set(name, freeze(list))
        behind.delete(name)
        tell(name)
        done()
      },
      /* A read that fails is not kept: each component goes back to asking for
         itself, and shows the failure where it always has. */
      error: () => {
        keeping.delete(name)
        rows.delete(name)
        tell(name)
        done()
      },
    })
  })
}

/** How long the first screen may wait for them. A slow phone reads years of entries in a tenth of a second. */
const PATIENCE_MS = 1200

let started: Promise<void> | null = null

/**
 * Start keeping the tables. Resolves when the first screen has what it needs,
 * or when it has waited long enough: a database that never opens must not hold
 * the page that says so. Safe to ask for again.
 */
export function holdTables(): Promise<void> {
  return (started ??= start())
}

function start(): Promise<void> {
  Dexie.on('storagemutated', parts => {
    // Each part is "idb://SpendrDB/<table>/<index>", or everything at once.
    for (const name of keeping)
      if ('all' in parts || Object.keys(parts).some(p => p.includes(`/${name}/`))) behind.add(name)
  })
  ALSO.forEach(keep)
  return Promise.race([
    Promise.all(FIRST.map(keep)).then(() => {}),
    new Promise<void>(done => setTimeout(done, PATIENCE_MS)),
  ])
}

/** Whether this table is kept here, so nobody need ask for it themselves. */
export const isHeld = (name: TableName) => keeping.has(name)

/** Every row of a table as of the last write, or undefined before it has been read. Not to be changed in place. */
export function held<K extends TableName>(name: K): RowOf<K>[] | undefined {
  return rows.get(name) as RowOf<K>[] | undefined
}

/**
 * One row, only if nothing has been written to its table since it was read.
 * For a form that fills itself once from it: starting from words a moment old
 * would save them over the newer ones.
 */
export function heldRow<K extends TableName>(name: K, id: unknown): RowOf<K> | null | undefined {
  if (behind.has(name)) return undefined
  const list = held(name)
  return list && (list.find(r => (r as { id?: unknown }).id === id) ?? null)
}

/** Hear when a table's rows change. Gives back the way to stop. */
export function onHeld(name: TableName, fn: () => void) {
  let set = listeners.get(name)
  if (!set) listeners.set(name, (set = new Set()))
  set.add(fn)
  return () => {
    set.delete(fn)
  }
}

/** For tests: forget everything. */
export function dropHeld() {
  started = null
  rows.clear()
  keeping.clear()
  listeners.clear()
  behind.clear()
}
