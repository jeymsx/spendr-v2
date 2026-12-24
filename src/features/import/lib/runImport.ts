import { applyBalanceEffects, openingFor } from '@/db/balances'
import db, { UNSYNCED } from '@/db/db'
import { PRIMED_META } from '@/features/achievements/lib/achievements'
import { LIMITS, VALID_TYPES, canImport, cleanText, nameIndex, nameKey } from '@/features/import/components/Shared'
import { roundMoney } from '@/shared/lib/money/currency'

import type { CarriedFields, ImportRow } from './csv'
import type { Transaction } from '@/types'

/**
 * Writing an import: the rows, the accounts and categories they need, and what
 * the rows do to the balances - all or nothing.
 *
 * ── Balances: each new row moves them once, and nothing else does ──
 *
 * The first version rebuilt EVERY account's balance from scratch, replaying
 * every transaction in the database from the opening balances typed into step
 * 3. That step only listed the accounts the file named, pre-filled with each
 * one's CURRENT balance - which already contains its existing transactions -
 * so the replay counted them twice. And an account the file did not name
 * started again from zero, losing the starting balance it was created with
 * (accounts are created with a balance and no transaction to explain it).
 * With a BPI account at 45,000 and a file of two September rows it came out
 * at 62,000, GCash fell to -1,000 and a paid-off card to -6,000.
 *
 * So the balances are no longer rebuilt. A row that is imported does what a
 * row saved from the form does - moves the accounts it names, by the same
 * arithmetic (db/balances.ts balanceMoves), once - and nothing already in the
 * wallet is touched. The opening balance is asked for only where there is
 * nothing to build on: an account the import creates.
 */

/** The colour a created account or category gets, as it always has. */
const NEW_COLOR = '#6b7280'

/** The fields a row can carry beyond the core columns - see csv.ts. */
const CARRIED = [
  'refundOf',
  'splitId',
  'installmentId',
  'toAmount',
  'toCurrency',
  'currency',
  'baseAmount',
  'baseCurrency',
  'adjust',
  'tags',
] as const satisfies ReadonlyArray<keyof CarriedFields>

/**
 * Which rows are new, and what they need that the wallet does not have yet.
 *
 * A row is skipped when its txId is already stored - or already seen earlier
 * in the same file, which would otherwise insert one transaction twice. A row
 * with no txId cannot be told from another, so it is always new.
 *
 * Accounts and categories are asked for by the rows that will be written
 * only: a skipped row naming an account that is gone must not bring it back.
 *
 * ── A name in a file is the wallet's name, however it is typed ──
 *
 * "cash" in a file is the Cash account, and so is "CASH " and a "Cash" with a
 * zero-width space in it: names are matched ignoring case, spacing and
 * invisible characters, and every row that comes out names the account or
 * category the way the WALLET spells it. A name the wallet lacks is created
 * once, in the spelling the file used first, cut to what the form allows.
 * Before this the forms refused a second "cash" beside "Cash" and the importer
 * made one.
 */
export function planImport(
  rows: ImportRow[],
  existing: { txIds: Iterable<string>; accountNames: Iterable<string>; categoryNames: Iterable<string> },
) {
  const seen = new Set(existing.txIds)
  const accounts = nameIndex(existing.accountNames, LIMITS.account)
  const categories = nameIndex(existing.categoryNames, LIMITS.category)
  const toInsert: ImportRow[] = []
  const newAccounts = new Set<string>()
  const newCategories = new Set<string>()

  for (const r of rows) {
    if (r.txId) {
      if (seen.has(r.txId)) continue
      seen.add(r.txId)
    }

    const row: ImportRow = { ...r, description: cleanText(r.description, LIMITS.description) }
    for (const field of ['account', 'fromAccount', 'toAccount'] as const) {
      if (!r[field]) continue
      const name = accounts.pick(r[field])
      row[field] = name || null
      if (name && !accounts.known(name)) newAccounts.add(name)
    }
    // The payment column names an account too (txHelpers writes it from one),
    // so it takes the same spelling, but it never makes an account by itself.
    if (r.payment) row.payment = accounts.pick(r.payment) || null
    if (r.category) {
      const name = categories.pick(r.category)
      row.category = name
      if (name && !categories.known(name)) newCategories.add(name)
    }
    toInsert.push(row)
  }

  return {
    toInsert,
    skipped: rows.length - toInsert.length,
    newAccounts: [...newAccounts],
    newCategories: [...newCategories],
  }
}

/**
 * A parsed row as it is stored.
 *
 * A row with no txId is given one. Sync pushes only rows that have a stable
 * id and then marks everything it looked at as synced, so an imported row
 * without one stayed on this device for good while looking as if it had
 * gone up.
 */
export function recordOf(r: ImportRow, now: string): Transaction {
  const record: Transaction = {
    txId: r.txId || crypto.randomUUID(),
    type: r.type,
    date: r.date,
    description: r.description,
    category: r.category,
    payment: r.payment ?? null, // present in Spendr's own export, null otherwise
    account: r.account ?? null,
    fromAccount: r.fromAccount ?? null,
    toAccount: r.toAccount ?? null,
    amount: r.amount,
  }
  for (const key of CARRIED) if (r[key] != null) (record as Partial<Record<typeof key, unknown>>)[key] = r[key]
  record.synced = UNSYNCED
  record.updatedAt = now
  return record
}

/**
 * A row that is safe to write: csv.ts found nothing wrong with it, and it is
 * what a ledger row has to be - a known type, a number for an amount, a date.
 * The reading is csv.ts's job; this is the last gate before the database, for
 * rows that come from anywhere else.
 */
function writable(r: ImportRow) {
  return canImport(r) && VALID_TYPES.has(r.type) && Number.isFinite(r.amount) && Number.isFinite(Date.parse(r.date))
}

export interface RunImportArgs {
  rows: ImportRow[]
  /** what each account the import CREATES held before the file's first row;
   *  absent means nothing */
  openingBalances?: Record<string, number | string>
  /** a limit to set on a credit account already in the wallet */
  creditLimits?: Record<string, number | string>
}

export interface ImportResult {
  imported: number
  skipped: number
  createdAccounts: string[]
  createdCategories: string[]
}

/**
 * Write the import. One database transaction, so a failure leaves the wallet
 * exactly as it was rather than with half the rows and none of the balance.
 *
 * A row the parser marked with a problem is left out and the rest are written:
 * the preview has already listed what was left out and why.
 */
export async function runImport({
  rows,
  openingBalances = {},
  creditLimits = {},
}: RunImportArgs): Promise<ImportResult> {
  const now = new Date().toISOString()

  return db.transaction('rw', [db.transactions, db.accounts, db.categories, db.balances, db.meta], async () => {
    const stored = await db.transactions.toArray()
    const accounts = await db.accounts.toArray()
    const categories = await db.categories.toArray()

    const plan = planImport(rows.filter(writable), {
      txIds: stored.map(t => t.txId).filter((id): id is string => !!id),
      accountNames: new Set(accounts.map(a => a.name)),
      categoryNames: new Set(categories.map(c => c.name)),
    })

    // Accounts the file names that the wallet lacks. Each starts at the
    // opening balance the person gave it; the rows then move it from there.
    // The balances arrive under the spelling step 3 showed, which can differ in
    // case or spacing from the one the rows settled on, so they are found by key.
    const openingByKey = new Map(Object.entries(openingBalances).map(([name, v]) => [nameKey(name, LIMITS.account), v]))
    for (const name of plan.newAccounts) {
      const opening = roundMoney(parseFloat(String(openingByKey.get(nameKey(name, LIMITS.account)) ?? 0)) || 0, 'PHP')
      await db.accounts.add({
        name,
        type: 'cash',
        balance: opening,
        opening: await openingFor(name, opening, 'PHP'),
        currency: 'PHP',
        color: NEW_COLOR,
      })
      await db.balances.put({ account: name, balance: opening })
    }

    for (const name of plan.newCategories) {
      await db.categories.add({ name, type: 'expense', icon: '📦', color: NEW_COLOR, budget: 0 })
    }

    if (plan.toInsert.length > 0) {
      const records = plan.toInsert.map(r => recordOf(r, now))
      await db.transactions.bulkAdd(records)
      /* History arriving, so the next look at achievements writes what it
         earns without a celebration for each - see PRIMED_META. In this same
         transaction, so no look can see the rows without the flag. */
      await db.meta.delete(PRIMED_META)
      // The balances, last: the accounts they land on exist by now.
      await applyBalanceEffects(records)
    }

    // A credit limit is set on a card that is already there; an account this
    // import made is a cash account and has none.
    for (const [name, limit] of Object.entries(creditLimits)) {
      const value = parseFloat(String(limit)) || 0
      if (!value) continue
      const card = accounts.find(
        a => a.type === 'credit' && nameKey(a.name, LIMITS.account) === nameKey(name, LIMITS.account),
      )
      if (card) await db.accounts.update(card.id!, { creditLimit: value })
    }

    return {
      imported: plan.toInsert.length,
      skipped: plan.skipped,
      createdAccounts: plan.newAccounts,
      createdCategories: plan.newCategories,
    }
  })
}
