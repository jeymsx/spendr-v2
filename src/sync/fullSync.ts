/** A device's first sync with an account, and the full sync. Part of sync/sync.ts. */

import { reconcileBalances } from '@/db/balances'
import db, { SYNCED, UNSYNCED, dbReady } from '@/db/db'
import { roundMoney } from '@/shared/lib/money/currency'

import { PENDING_KEY, flushPendingDeletes } from './deletes'
import { SYNCED_WITH_KEY, deviceStanding, accountHasData, localOnlyDeltas } from './firstSync'
import { fetchAllRows, pullScope, syncFromSupabase } from './pull'
import { optionalSync, pushLedger, recheckLedgerOnce, syncToSupabase } from './push'
import { forgetSent } from './pushNotes'
import { getSupabase } from './supabase'
import { asRemoteWrites } from './syncSignal'
import { pullDeletions, resetWatermarks } from './watermarks'

import type { Account, RemoteAccount, RemoteTransaction, Transaction } from '@/types'

// ── Deduplicate local accounts ────────────────────────────────────────────────
// Seed and pull can race on a fresh device, both creating a Cash record.
// Keep the record with the most recent updatedAt (the one from pull has the
// correct balance); delete any extras with the same name.

async function deduplicateLocalAccounts() {
  const accounts = await db.accounts.toArray()
  const seen: Record<string, Account> = {}
  for (const acct of accounts) {
    const prev = seen[acct.name]
    if (!prev) {
      seen[acct.name] = acct
      continue
    }
    const prevTs = prev.updatedAt ? new Date(prev.updatedAt).getTime() : 0
    const currTs = acct.updatedAt ? new Date(acct.updatedAt).getTime() : 0
    if (currTs > prevTs || (currTs === prevTs && (acct.balance ?? 0) > (prev.balance ?? 0))) {
      await db.accounts.delete(prev.id!)
      seen[acct.name] = acct
    } else {
      await db.accounts.delete(acct.id!)
    }
  }
}

// ── A device's first sync with an account ────────────────────────────────────
//
// See sync/firstSync.ts for the night that made this necessary.

/** What each side holds, for the question a device's first sync asks. */
export interface FirstSyncInfo {
  remote: { transactions: number; accounts: number }
  local: { transactions: number }
  previousUser?: boolean
}

/**
 *   account  the account's data replaces this device's
 *   both     this device's entries are added to the account's; where the
 *            two share an account or a category, the account's copy stays
 */
export type FirstSyncChoice = 'account' | 'both'

/** Thrown by fullSync when it will not sync until the person has chosen. */
export class FirstSyncChoiceNeeded extends Error {
  info: FirstSyncInfo

  constructor(info: FirstSyncInfo) {
    super('This account already has data')
    this.name = 'FirstSyncChoiceNeeded'
    this.info = info
  }
}

async function countRemote(tableName: string, userId: string) {
  const { count, error } = await (
    await getSupabase()
  )
    .from(tableName)
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if (error) throw new Error(`${tableName} count: ${error.message}`)
  return count ?? 0
}

/**
 * Whether this sync is a device meeting an account that already has data,
 * and if so, what each side holds. Null means sync as always.
 *
 * Marks the device as synced with an EMPTY account straight away, before
 * anything is pushed. If that first push stops part-way, the next sync must
 * finish it as an ordinary sync, not ask whether the half it managed to
 * upload should replace the device it came from.
 */
export async function checkFirstSync(userId: string): Promise<FirstSyncInfo | null> {
  /* lastSync rather than the watermarks as the trace of an earlier sync:
     SyncManager writes it only once a whole sync has succeeded, while a
     watermark moves in the middle of one - including a first sync that then
     failed, which must ask again rather than pass for an old device. */
  const [mark, last] = await Promise.all([db.meta.get(SYNCED_WITH_KEY), db.meta.get('lastSync')])
  const standing = deviceStanding({
    userId,
    // meta holds every kind of value; this key only ever holds a user id.
    mark: (mark?.value ?? null) as string | null,
    syncedBefore: !!last?.value,
  })
  if (standing === 'known') return null
  if (standing === 'backfill') {
    await db.meta.put({ key: SYNCED_WITH_KEY, value: userId })
    return null
  }

  /* The device last synced with somebody else. Its stream positions are
     theirs, and a delta pull from them would step over most of this
     account's history. */
  if (mark?.value) await resetWatermarks()

  const [transactions, accounts] = await Promise.all([
    countRemote('transactions', userId),
    countRemote('accounts', userId),
  ])
  const local = { transactions: await db.transactions.count() }
  if (!accountHasData({ transactions, accounts })) {
    /* An empty account on a device somebody ELSE last used: their ledger is
       on it, and carrying on would make it this account's - shown as its own
       and sent to its cloud. Asked, unless there is nothing of theirs here. A
       device that has never synced with anyone is somebody setting up, and
       carries on as before. */
    const theirs =
      !!mark?.value && (local.transactions > 0 || (await db.notes.count()) > 0 || (await db.accounts.count()) > 1)
    if (!theirs) {
      await db.meta.put({ key: SYNCED_WITH_KEY, value: userId })
      return null
    }
    return { remote: { transactions, accounts }, local, previousUser: true }
  }
  return { remote: { transactions, accounts }, local, previousUser: !!mark?.value }
}

/**
 * Deletes this device queued before it ever met the account.
 *
 * They are queued by name, and on this device "Food" or "Cash" meant this
 * device's row. Flushed against the account, they would delete the account's
 * Food and Cash.
 */
async function forgetQueuedDeletes() {
  await db.meta.bulkDelete([PENDING_KEY, 'deletedTxIds'])
}

/** "Use my account's data": everything the account will replace, gone first. */
async function clearLocalLedger() {
  /* Everything that is a person's, not the device's: notes, folders and the
     notifications worked out from their ledger too. Those were left behind,
     so "Use my account's data" on a phone somebody else had used kept their
     notes and their budget alerts on screen - and sent their unsent notes up
     into the new account. */
  const tables = [
    db.transactions,
    db.balances,
    db.accounts,
    db.categories,
    db.debts,
    db.recurring,
    db.templates,
    db.goals,
    db.challenges,
    db.badges,
    db.trash,
    db.notes,
    db.note_folders,
    db.notifications,
    db.wishes,
    db.trips,
  ]
  await db.transaction('rw', [...tables, db.meta], async () => {
    for (const t of tables) await t.clear()
    // And what they set about themselves: their name, their settings. The account's own come down with the pull.
    for (const key of PERSONAL_META_KEYS) await db.meta.delete(key)
  })
  await resetWatermarks()
}

/**
 * meta keys that belong to the person, not the device: cleared when a device
 * changes hands (clearLocalLedger). The device's own - onboarded, the sync
 * bookkeeping, the app lock - stay.
 */
const PERSONAL_META_KEYS = [
  'displayName',
  'userName',
  'currency',
  'skipConfirm',
  'budgetRollover',
  'netWorthMode',
  'netWorthDebts',
  'forecastFloor',
  'forecastSettings',
  'trendSettings',
  'dismissedBills',
  'gettingStarted',
  'deletedTxIds',
  'yearPlan',
  'smartLogging',
  'paydayPlan',
  'tidyLeft',
  'weekSummary',
  'weekTries',
]

/**
 * "Keep both", before the pull: which of this device's entries the server
 * lacks, and what they did to the accounts the server has. Read before the
 * pull, which replaces those accounts' balances with the account's.
 */
async function planKeepBoth(userId: string) {
  const [txs, remoteTxs, remoteAccounts] = await Promise.all([
    db.transactions.toArray(),
    fetchAllRows<Pick<RemoteTransaction, 'id' | 'tx_id'>>(
      'transactions',
      userId,
      await getSupabase(),
      null,
      'id,tx_id',
    ),
    fetchAllRows<Pick<RemoteAccount, 'id' | 'name'>>('accounts', userId, await getSupabase(), null, 'id,name'),
  ])
  const remoteTxIds = new Set(remoteTxs.map(r => r.tx_id).filter((id): id is string => Boolean(id)))

  return {
    deltas: localOnlyDeltas(txs, remoteTxIds, new Set(remoteAccounts.map(r => r.name))),
    /* Marked as uploaded already when this device last synced with someone
       else. The push only sends what is not, so these would stay here. */
    upload: txs.filter(t => t.txId && !remoteTxIds.has(t.txId) && t.synced === SYNCED).map(t => t.id!),
  }
}

async function applyKeepBoth({ deltas, upload }: { deltas: Map<string, number>; upload: number[] }) {
  await db.transaction('rw', [db.accounts, db.balances, db.transactions], async () => {
    for (const [name, delta] of deltas) {
      const acct = await db.accounts.where('name').equals(name).first()
      if (!acct) continue
      const balance = roundMoney((acct.balance ?? 0) + delta, acct.currency)
      await db.accounts.update(acct.id!, { balance })
      await db.balances.put({ account: name, balance })
    }
    if (upload.length) await db.transactions.where('id').anyOf(upload).modify({ synced: UNSYNCED })
  })
}

// ── Full sync ─────────────────────────────────────────────────────────────────

/**
 * @param opts  `choice`: the answer to
 *   FirstSyncChoiceNeeded; ignored when there is nothing to choose. `quick`:
 *   a push that a change asked for - the ledger goes up before the pull, so a
 *   transaction is in the cloud within a round trip rather than after every
 *   table has been read, and the pull is only of the tables in `only`, the
 *   ones about to be sent; `only`: see syncToSupabase
 * @returns  what came down, and whether this was the device's first sync
 */
export async function fullSync(
  userId: string,
  {
    choice = null,
    quick = false,
    only = null,
  }: { choice?: FirstSyncChoice | null; quick?: boolean; only?: Set<string> | null } = {},
): Promise<{ added: Transaction[]; first: boolean }> {
  if (!userId) throw new Error('Not authenticated')
  // Wait for the initial seed to complete so the pull doesn't race with it
  // and create duplicate seeded records (e.g. two Cash accounts).
  await dbReady

  /* Before anything touches the server: a device meeting an account that
     already has data is not merged by timestamp. See sync/firstSync.ts. */
  const first = await checkFirstSync(userId)
  if (first && choice !== 'account' && choice !== 'both') throw new FirstSyncChoiceNeeded(first)
  if (first) {
    await forgetQueuedDeletes()
    await resetWatermarks()
    if (choice === 'account') await clearLocalLedger()
    /* "Keep both": this device's rows go up beside the account's. Whatever
       note they carry of having been sent was made against another account,
       so it goes; the pull below then marks the rows it matches as the
       account's, and what is left unmarked is what only this device has. */
    else await forgetSent()
  }

  // Land queued deletions first, so the pull below can't resurrect them.
  await flushPendingDeletes(userId)
  if (!first) await recheckLedgerOnce()
  /* And the ones somebody else made. Before the content pull rather than
     after: a row deleted remotely is not in the content pull anyway, and
     doing it first means a device coming back from a long absence sheds what
     is gone before it starts merging what is not. */
  await asRemoteWrites(() => optionalSync('deletions pull', () => pullDeletions(userId)))
  /* What this device has written, on its way: the ledger first (see
     pushLedger), on every sync but a device's first. After the deletions, so
     a row removed elsewhere is gone before it is sent. Before the pull rather
     than after it: an expense saved offline used to wait for every table to
     be read, and a connection just come back that failed one of those reads
     (the notes) ended the sync with the expense still on the phone. */
  if (quick || !first) await pushLedger(userId)

  const keepBoth = first && choice === 'both' ? await planKeepBoth(userId) : null

  // Pull so a fresh device gets correct remote state before pushing.
  const { added } = await asRemoteWrites(() =>
    syncFromSupabase(userId, { first: !!first, only: quick && only ? pullScope(only) : null }),
  )
  if (keepBoth) await applyKeepBoth(keepBoth)
  // The pull leaves this to the first sync, until the choice is carried out: see syncFromSupabase.
  if (first) await asRemoteWrites(() => reconcileBalances())
  // Clean up any duplicates that seed vs. pull races may have left behind.
  await deduplicateLocalAccounts()
  await syncToSupabase(userId, { only })

  /* Last, so a first sync that fails anywhere above asks again next time
     rather than carrying on as an ordinary merge. */
  if (first) await db.meta.put({ key: SYNCED_WITH_KEY, value: userId })
  return { added, first: !!first }
}
