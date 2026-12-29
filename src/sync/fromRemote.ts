/** Supabase rows to Dexie rows. Part of sync/sync.ts. */

import { SYNCED } from '@/db/db'
import { noteTitle, docText } from '@/features/notes/lib/noteText'
import { cleanTags, normalizeTag } from '@/shared/lib/tagWords'

import type {
  Account,
  Category,
  ChallengeRow,
  Debt,
  Goal,
  NoteDoc,
  NoteFolderRow,
  NoteRow,
  PastLimit,
  Recurring,
  Template,
  Transaction,
  TrashRow,
  TripRow,
  WishRow,
  WishStatus,
  RemoteAccount,
  RemoteCategory,
  RemoteChallenge,
  RemoteDebt,
  RemoteGoal,
  RemoteNote,
  RemoteNoteFolder,
  RemoteRecurring,
  RemoteTemplate,
  RemoteTransaction,
  RemoteTrash,
  RemoteTrip,
  RemoteWish,
} from '@/types'

// ── Row mapping: Supabase → Dexie ─────────────────────────────────────────────

/** A transaction the cloud has, with the stable id every reader of one asks for first. */
export type KnownRemoteTransaction = RemoteTransaction & { tx_id: string }

/** Whether a row from the cloud has its tx_id - the rows without one are passed over. */
export function hasTxId(row: RemoteTransaction): row is KnownRemoteTransaction {
  return !!row.tx_id
}

/** @param row  a row as Supabase returned it */
export function toDexieRecord(row: KnownRemoteTransaction): Transaction {
  const type = row.type
  return {
    txId: row.tx_id,
    type,
    date: row.transaction_date,
    description: row.description,
    category: row.category,
    account: type === 'expense' ? row.from_account : type === 'inflow' ? row.to_account : null,
    fromAccount: type === 'transfer' ? row.from_account : null,
    toAccount: type === 'transfer' ? row.to_account : null,
    amount: row.amount,
    refundOf: row.refund_of ?? null,
    splitId: row.split_id ?? null,
    settles: row.settles ?? null,
    creditSyncId: row.credit_sync_id ?? null,
    recurringSyncId: row.recurring_sync_id ?? null,
    // Only when the cloud has it: a null must not blank the one this device wrote (db/bills.ts).
    ...(row.recurring_prev_date ? { recurringPrevDate: row.recurring_prev_date } : {}),
    currency: row.currency ?? null,
    baseAmount: row.base_amount ?? null,
    baseCurrency: row.base_currency ?? null,
    /* Only when the remote HAS the column. A database that has not had 019
       returns rows without the key, and writing null here would wipe a
       received leg this device knows about - the pull spreads this over the
       local row, so an absent key has to stay absent. */
    ...('to_amount' in row ? { toAmount: row.to_amount ?? null, toCurrency: row.to_currency ?? null } : {}),
    // 023. Only when set - a row is never un-marked - for the same reason as above.
    ...(row.adjust ? { adjust: row.adjust } : {}),
    // 041. Only when the cloud has the columns, null included: taking a tag off is an edit too.
    ...('tags' in row ? { tags: row.tags?.length ? cleanTags(row.tags) : null } : {}),
    ...('outside_limits' in row ? { outsideLimits: row.outside_limits ? true : null } : {}),
    synced: SYNCED,
    updatedAt: row.updated_at,
  }
}

/**
 * The stable id, folded in ONLY when the remote actually has one.
 *
 * Spread rather than `syncId: row.sync_id ?? null`, for the same reason
 * templateToRow spreads created_at: an explicit null would be WRITTEN, and
 * writing null here erases the local identity every time a device pulls from
 * a database that has not been stamped yet. Absent has to stay absent.
 */
const syncIdOf = (row: { sync_id?: string | null }): { syncId?: string } => (row.sync_id ? { syncId: row.sync_id } : {})

/** @param row  a row as Supabase returned it */
export function rowToAccount(row: RemoteAccount): Account {
  return {
    ...syncIdOf(row),
    name: row.name,
    type: row.type,
    role: row.role,
    balance: row.balance,
    // What the cloud holds is, by definition, what it has been sent (pushBalances).
    ...(row.balance != null && Number.isFinite(Number(row.balance)) ? { balanceSent: Number(row.balance) } : {}),
    // 033. Only when the cloud has one: a null must not blank the one this device worked out.
    ...(row.opening_balance != null && Number.isFinite(Number(row.opening_balance))
      ? { opening: Number(row.opening_balance) }
      : {}),
    currency: row.currency,
    creditLimit: row.credit_limit,
    statementDate: row.statement_date,
    dueDate: row.due_date,
    cutoffDate: row.cutoff_date,
    minimumPayment: row.minimum_payment,
    /* Undefined when 007 has not run, which normalises to "no estimate"
       rather than an error - same shape as design/custom_color above. */
    interestRate: row.interest_rate ?? null,
    lateFee: row.late_fee ?? null,
    color: row.color,
    qrImage: row.qr_image ?? null,
    parentName: row.parent_name ?? null,
    // 045. Only when the column is there: a cloud without it must not blank the bank picked here.
    ...(row.bank !== undefined ? { bank: row.bank } : {}),
    // undefined when the column does not exist yet, which normalizeDesign
    // renders as 'classic' - so a pull from a pre-migration table is a
    // no-op here rather than an error.
    design: row.design ?? null,
    customColor: row.custom_color ?? false,
    sort_order: row.sort_order ?? 0,
    /* 023. Only when set: none of these is ever cleared back to nothing, and
       a database without the columns must not blank what this device knows. */
    ...(row.kind ? { kind: row.kind } : {}),
    ...(row.invested_start != null ? { investedStart: row.invested_start } : {}),
    ...(row.valued_at ? { valuedAt: row.valued_at } : {}),
    updatedAt: row.updated_at,
  }
}

/** @param row  a row as Supabase returned it */
export function rowToCategory(row: RemoteCategory): Category {
  return {
    ...syncIdOf(row),
    name: row.name,
    icon: row.icon,
    color: row.color,
    type: row.type,
    budget: row.budget,
    sort_order: row.sort_order ?? 0,
    /* 032. Only when the server has a value: a database that has not had the
       migration returns rows without the keys, and a category nobody has set
       a carry-over on returns nulls - neither says anything about this
       device's choice, and spreading a null over it would un-set it. The app
       only ever turns a carry-over on or off, never back to "unset", so a
       null is always "never set", the same reading 023's columns get. */
    ...(row.rollover != null ? { rollover: !!row.rollover } : {}),
    ...(row.rollover_from ? { rolloverFrom: row.rollover_from } : {}),
    // 040, and the same reading: nothing there says nothing about this device's.
    ...(Array.isArray(row.past_limits) ? { pastLimits: row.past_limits.filter(isPastLimit) } : {}),
    updatedAt: row.updated_at,
  }
}

/** One entry of the past_limits column, which could hold anything. */
function isPastLimit(p: unknown): p is PastLimit {
  const past = p as Partial<PastLimit> | null
  return typeof past?.before === 'string' && typeof past.limit === 'number'
}

/** @param row  a row as Supabase returned it */
export function rowToDebt(row: RemoteDebt): Debt {
  return {
    ...syncIdOf(row),
    name: row.name,
    contact: row.contact,
    amount: row.amount,
    amountPaid: row.amount_paid,
    dueDate: row.due_date,
    type: row.type,
    notes: row.notes,
    createdAt: row.created_at,
    sourceTxId: row.source_tx_id ?? null,
    sourceCategory: row.source_category ?? null,
    archivedAt: row.archived_at ?? null,
    updatedAt: row.updated_at,
  }
}

/** @param row  a row as Supabase returned it */
export function rowToRecurring(row: RemoteRecurring): Recurring {
  return {
    ...syncIdOf(row),
    name: row.name,
    amount: row.amount,
    category: row.category,
    account: row.account,
    frequency: row.frequency,
    nextDate: row.next_date,
    active: row.active,
    split: row.split ?? null,
    /* 023. Only when there is one: every row written since says 'inflow' or
       'expense' outright, and a null is a bill from before the column - left
       absent, so it cannot turn a salary this device knows back into a bill. */
    ...(row.type ? { type: row.type } : {}),
    /* 032. Only when there is one, for the same reason: a database without
       the column, or a bill from before it, must not blank the day this
       device knows the bill falls on. */
    ...(row.due_day != null ? { dueDay: Number(row.due_day) } : {}),
    /* 039. Only when there is one: a database without the column must not
       blank where a transfer this device knows goes. */
    ...(row.to_account ? { toAccount: row.to_account } : {}),
    // 039. The same: a database without the column must not undo days chosen here.
    ...(Array.isArray(row.semi_days) && row.semi_days.length === 2 ? { semiDays: row.semi_days.map(Number) } : {}),
    updatedAt: row.updated_at,
  }
}

/** @param row  a row as Supabase returned it */
export function rowToTemplate(row: RemoteTemplate): Template {
  return {
    ...syncIdOf(row),
    name: row.name,
    type: row.type,
    amount: row.amount,
    description: row.description,
    category: row.category,
    account: row.account,
    fromAccount: row.from_account,
    toAccount: row.to_account,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** @param row  a row as Supabase returned it */
export function rowToGoal(row: RemoteGoal): Goal {
  return {
    ...syncIdOf(row),
    name: row.name,
    icon: row.icon,
    target: row.target ?? 0,
    // Postgres can hand back null for an empty jsonb column, and every reader
    // treats `accounts` as an array - Array.isArray rather than ?? [] so a
    // malformed value degrades to "no account attached" instead of throwing
    // inside the allocator.
    accounts: Array.isArray(row.accounts) ? row.accounts : [],
    targetDate: row.target_date,
    priority: row.priority ?? 0,
    archivedAt: row.archived_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    synced: SYNCED,
  }
}

/** @param row  a row as Supabase returned it */
export function rowToChallenge(row: RemoteChallenge): ChallengeRow {
  return {
    ...syncIdOf(row),
    key: row.key,
    params: isObject(row.params) ? row.params : {},

    startDay: row.start_day,
    endDay: row.end_day,
    status: row.status ?? 'active',
    startedAt: row.started_at ?? null,
    finishedAt: row.finished_at ?? null,
    updatedAt: row.updated_at,
    synced: SYNCED,
  }
}

/**
 * A note from the server. Its title and text are worked out here, from the
 * document itself, rather than taken from the row.
 *
 * `pushed`: it is on the server, so deleting it for good has to delete it
 * there too (features/notes/lib/notes.ts deleteNoteForever).
 *
 * @param row  a row as Supabase returned it
 */
export function rowToNote(row: RemoteNote): NoteRow {
  const doc: NoteDoc = isDocNode(row.content) && row.content.type === 'doc' ? row.content : { type: 'doc', content: [] }
  return {
    ...syncIdOf(row),
    doc,
    title: noteTitle(doc),
    text: docText(doc),
    pinned: !!row.pinned,
    /* Only when the server has the columns: a row from before 028 says
       nothing about filing, and must not clear what this device has set. */
    ...('tags' in row ? { tags: Array.isArray(row.tags) ? row.tags.map(String) : [] } : {}),
    ...('folder_sync_id' in row ? { folder: row.folder_sync_id ?? null } : {}),
    createdAt: row.created_at ?? null,
    editedAt: row.edited_at ?? row.updated_at ?? null,
    deletedAt: row.deleted_at ?? null,
    updatedAt: row.updated_at,
    synced: SYNCED,
    pushed: true,
  }
}

export function rowToFolder(row: RemoteNoteFolder): NoteFolderRow {
  return {
    ...syncIdOf(row),
    name: String(row.name ?? ''),
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at,
    synced: SYNCED,
  }
}

export function rowToWish(row: RemoteWish): WishRow {
  const status = isWishStatus(row.status) ? row.status : 'waiting'
  return {
    ...syncIdOf(row),
    name: String(row.name ?? ''),
    price: Number(row.price) || 0,
    currency: row.currency ?? null,
    link: row.link ?? null,
    note: row.note ?? null,
    coolUntil: row.cool_until ?? null,
    status,
    decidedAt: row.decided_at ?? null,
    txId: row.tx_id ?? null,
    goalName: row.goal_name ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at,
    synced: SYNCED,
  }
}

export function rowToTrip(row: RemoteTrip): TripRow {
  const budget = Number(row.budget)
  return {
    ...syncIdOf(row),
    tag: normalizeTag(row.tag),
    start: row.starts_on ?? null,
    end: row.ends_on ?? null,
    budget: row.budget != null && Number.isFinite(budget) ? budget : null,
    currency: row.currency ?? null,
    outside: row.outside_limits !== false,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at,
    synced: SYNCED,
  }
}

export function rowToTrash(row: RemoteTrash): TrashRow {
  const entry: Record<string, unknown> = isObject(row.entry) ? row.entry : {}
  /* The copies are what trashToRow sent up, read back as the cloud's JSON. A
     list is taken as what it was written as; anything else is no list. */
  const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
  return {
    ...syncIdOf(row),
    deletedAt: row.deleted_at,
    txs: list<TrashRow['txs'][number]>(entry.txs),
    debts: list<TrashRow['debts'][number]>(entry.debts),
    unhooked: list<TrashRow['unhooked'][number]>(entry.unhooked),
    paid: list<TrashRow['paid'][number]>(entry.paid),
    updatedAt: row.updated_at,
    synced: SYNCED,
  }
}

/** A ProseMirror node as the cloud's jsonb holds it: an object with a type. */
function isDocNode(v: unknown): v is NoteDoc {
  return isObject(v) && typeof v.type === 'string'
}

function isObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object'
}

const WISH_STATUSES: readonly string[] = ['waiting', 'bought', 'skipped', 'saving']

function isWishStatus(v: unknown): v is WishStatus {
  return typeof v === 'string' && WISH_STATUSES.includes(v)
}
