/**
 * Finding rows that are the same row.
 *
 * ── Where they came from ──
 *
 * debts, recurring and templates resolve sync conflicts on
 * `(user_id, local_id)`, and local_id is a Dexie auto-increment counter that
 * `clear()` does not reset. Restore a JSON backup and the same twelve debts
 * come back as ids 26-39; the next push matches nothing and inserts twelve
 * more. Do it twice and there are three copies of everything.
 *
 * migration 011 gives every row a syncId so it stops happening. This is for
 * what is already there.
 *
 * ── Identical, or not a duplicate ──
 *
 * The key is every field that carries meaning, not a loose signature. Two
 * ₱57 rides owed to Nicus on different days are two debts and must survive as
 * two, so `createdAt` is in the key; a copy whose amountPaid has moved is a
 * row somebody settled against and must survive too, so `amountPaid` is in
 * the key as well.
 *
 * The cost of being strict is a duplicate this misses, which stays visible
 * and can be deleted by hand. The cost of being loose is silently destroying
 * a real debt. Those are not comparable, so the key is strict.
 *
 * ── Which copy survives ──
 *
 * The one the server already knows: a row carrying a syncId has been pushed,
 * so keeping it means the remote row it stamped stays valid and only the
 * unstamped strays need sweeping. Failing that, the lowest id, which is
 * stable and reproducible rather than whatever the table happened to return
 * first.
 */

/** What every deduplicated row carries: the ids a survivor is picked by,
 *  and the name a remote delete is told. */
export interface DedupeRow {
  id?: number
  syncId?: string
  name?: string | null
}

export interface DuplicateGroup<R extends DedupeRow = DedupeRow> {
  key: string
  keep: R
  drop: R[]
}

export type DedupeTable = 'debts' | 'recurring' | 'templates'

export interface DedupeTablePlan {
  groups: DuplicateGroup[]
  rows: number
  real: number
  removes: number
}

export type DedupePlan = Record<DedupeTable, DedupeTablePlan> & { total: number }

export type DedupeTables = { [T in DedupeTable]?: readonly DedupeRow[] | null }

/** Fields that make a debt what it is. Anything absent counts as absent. */
const DEBT_KEY = [
  'contact',
  'name',
  'amount',
  'amountPaid',
  'type',
  'notes',
  'dueDate',
  'createdAt',
  'sourceTxId',
  'sourceCategory',
]

/** A bill. `nextDate` is in here on purpose: two rows at different points in
 *  their cycle are not interchangeable, whatever else they share. */
const RECURRING_KEY = ['name', 'amount', 'category', 'account', 'frequency', 'nextDate', 'active']

const TEMPLATE_KEY = ['name', 'type', 'amount', 'description', 'category', 'account', 'fromAccount', 'toAccount']

export const DEDUPE_KEYS: Record<DedupeTable, string[]> = {
  debts: DEBT_KEY,
  recurring: RECURRING_KEY,
  templates: TEMPLATE_KEY,
}

/**
 * A row's identity, as a string.
 *
 * null, undefined and '' all normalise to the same thing, because a field one
 * copy stores as null and another omits entirely is not a difference anybody
 * typed - it is two versions of the client disagreeing about how to say
 * "nothing".
 */
export function rowKey(row: object, fields: readonly string[]) {
  // Read by field name, whichever table the row came from.
  const byField = row as Record<string, unknown> | null | undefined
  return fields
    .map(f => {
      const v = byField?.[f]
      if (v == null || v === '') return ''
      return typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v)
    })
    .join('\0')
}

/**
 * Group rows by identity and say which copy to keep.
 *
 * Returns one entry per group that HAS duplicates. A row that is unique to
 * itself is not mentioned, so an empty array means there is nothing to do.
 */
export function duplicateGroups<R extends DedupeRow>(
  rows: readonly (R | null | undefined)[] | null | undefined,
  fields: readonly string[],
): DuplicateGroup<R>[] {
  const byKey = new Map<string, R[]>()
  for (const row of rows ?? []) {
    if (!row) continue
    const k = rowKey(row, fields)
    const at = byKey.get(k)
    if (at) at.push(row)
    else byKey.set(k, [row])
  }

  const out: DuplicateGroup<R>[] = []
  for (const [key, group] of byKey) {
    if (group.length < 2) continue
    const sorted = [...group].sort((a, b) => {
      /* Stamped first - the server already knows that one. */
      const aS = a.syncId ? 0 : 1
      const bS = b.syncId ? 0 : 1
      if (aS !== bS) return aS - bS
      return (a.id ?? 0) - (b.id ?? 0)
    })
    out.push({ key, keep: sorted[0], drop: sorted.slice(1) })
  }
  return out
}

/**
 * What a cleanup would do, across all three tables, without doing any of it.
 *
 * This is what the confirmation screen counts. Same function runs the repair,
 * so what you are shown and what happens cannot drift apart.
 */
export function planDedupe<T extends DedupeTables>(tables: T | null | undefined): DedupePlan {
  // Filled in below: one entry per table, then the total.
  const plan = {} as DedupePlan
  let total = 0

  for (const [name, fields] of Object.entries(DEDUPE_KEYS) as Array<[DedupeTable, string[]]>) {
    const rows = tables?.[name] ?? []
    const groups = duplicateGroups(rows, fields)
    const removes = groups.reduce((s, g) => s + g.drop.length, 0)
    plan[name] = { groups, rows: rows.length, real: rows.length - removes, removes }
    total += removes
  }

  plan.total = total
  return plan
}
