/**
 * The shapes Supabase holds, one interface per table, as sync/sync reads and
 * writes them.
 *
 * ── Why they are typed at all ──
 *
 * The client is created without a generated schema, so every row it returns
 * is untyped. The mappers in sync/fromRemote.ts and toRemote*.ts are the
 * one place the two schemas meet - Dexie's camelCase rows on one side, these
 * snake_case columns on the other - and a column misspelt on either side used
 * to be an `undefined` that synced silently. Typed here, the mapping is
 * checked both ways: a Dexie row turned into one of these, and one of these
 * turned back.
 *
 * ── Why so many columns are optional ──
 *
 * For the reason rows.ts gives, and one more: a column that arrives with a
 * migration (OPTIONAL_COLS in sync/columns.ts) is absent from every row
 * of a database that has not run it yet, and the readers are written to cope.
 * Optional here means "may be missing from a row the cloud sends"; the
 * mappers that write rows still write every column they know.
 *
 * `id` is the cloud's own primary key, present on every row read back and
 * never sent. `user_id` is sent on every write and filtered on every read.
 *
 * ── Why type aliases and not interfaces ──
 *
 * A row on its way up is also handled as plain columns - dropped one at a
 * time when the cloud does not know one (sync/columns.ts), matched by
 * whichever columns a queued delete names - and only an object type written
 * as an alias can be read as a Record<string, unknown> without a cast.
 */

import type { BillSplit, SettlePart } from './rows'

/** What every synced table has: the cloud's key, its owner, and the stamp. */
export type RemoteRowBase = {
  /** a uuid the cloud makes */
  id?: string
  user_id?: string
  updated_at?: string
}

/** A row of `transactions`. `from_account`/`to_account` carry every type,
 *  where Dexie keys a one-sided entry on `account`. */
export type RemoteTransaction = RemoteRowBase & {
  local_id?: number | null
  tx_id?: string | null
  type: string
  transaction_date: string
  description?: string
  category?: string | null
  from_account?: string | null
  to_account?: string | null
  amount: number
  refund_of?: string | null
  split_id?: string | null
  /** jsonb (013): which debts a settlement moved, and by how much. */
  settles?: SettlePart[] | null
  credit_sync_id?: string | null
  recurring_sync_id?: string | null
  recurring_prev_date?: string | null
  currency?: string | null
  base_amount?: number | null
  base_currency?: string | null
  to_amount?: number | null
  to_currency?: string | null
  adjust?: string | null
  /** text[] (041). */
  tags?: string[] | null
  outside_limits?: boolean | null
  synced?: boolean
}

export type RemoteAccount = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  name: string
  type: string
  role?: string | null
  balance?: number
  opening_balance?: number | null
  currency?: string
  credit_limit?: number | null
  statement_date?: number | null
  due_date?: number | null
  cutoff_date?: number | null
  minimum_payment?: number | null
  interest_rate?: number | null
  late_fee?: number | null
  color?: string
  qr_image?: string | null
  parent_name?: string | null
  bank?: string | null
  design?: string | null
  custom_color?: boolean | null
  sort_order?: number
  kind?: string | null
  invested_start?: number | null
  valued_at?: string | null
}

export type RemoteCategory = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  name: string
  icon?: string
  color?: string
  type?: string
  budget?: number
  sort_order?: number
  rollover?: boolean | null
  rollover_from?: string | null
  /** jsonb (040): the limits it had before, checked on the way in. */
  past_limits?: unknown
}

export type RemoteDebt = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  name: string
  contact?: string | null
  amount: number
  amount_paid?: number
  due_date?: string | null
  type: string
  notes?: string | null
  created_at?: string | null
  source_tx_id?: string | null
  source_category?: string | null
  archived_at?: string | null
}

export type RemoteRecurring = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  name: string
  amount: number
  category?: string | null
  account?: string | null
  frequency: string
  next_date: string
  active?: boolean
  split?: BillSplit | null
  type?: string | null
  due_day?: number | null
  to_account?: string | null
  semi_days?: number[] | null
}

export type RemoteTemplate = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  name: string
  type: string
  amount?: number | null
  description?: string | null
  category?: string | null
  account?: string | null
  from_account?: string | null
  to_account?: string | null
  created_at?: string
}

export type RemoteGoal = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  name: string
  icon?: string | null
  target?: number | null
  /** jsonb: Postgres can hand back null, or anything, for it. */
  accounts?: unknown
  target_date?: string | null
  priority?: number | null
  archived_at?: string | null
  created_at?: string | null
}

/** No local_id and no sync_id: the key is the identity (006_badges.sql). */
export type RemoteBadge = RemoteRowBase & {
  key: string
  earned_at?: string | null
}

export type RemoteChallenge = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  key: string
  /** jsonb: whatever that challenge was started with. */
  params?: unknown
  start_day: string
  end_day: string
  status?: 'active' | 'won' | 'lost' | 'quit' | null
  started_at?: string | null
  finished_at?: string | null
}

/** One deletion in Recently deleted, its rows as a jsonb document. */
export type RemoteTrash = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  deleted_at: string
  /** jsonb: { txs, debts, unhooked, paid }, read back as unknown and narrowed. */
  entry?: unknown
}

export type RemoteNote = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  title?: string
  /** jsonb: a ProseMirror document, checked on the way in (rowToNote). */
  content?: unknown
  pinned?: boolean | null
  tags?: unknown
  folder_sync_id?: string | null
  created_at?: string | null
  edited_at?: string | null
  deleted_at?: string | null
}

export type RemoteNoteFolder = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  name?: string | null
  created_at?: string | null
}

export type RemoteWish = RemoteRowBase & {
  sync_id?: string | null
  local_id?: number | null
  name?: string | null
  price?: number | string | null
  currency?: string | null
  link?: string | null
  note?: string | null
  cool_until?: string | null
  status?: string | null
  decided_at?: string | null
  tx_id?: string | null
  goal_name?: string | null
  created_at?: string | null
}

export type RemoteTrip = RemoteRowBase & {
  sync_id?: string | null
  tag?: string | null
  starts_on?: string | null
  ends_on?: string | null
  budget?: number | string | null
  currency?: string | null
  outside_limits?: boolean | null
  created_at?: string | null
}

/** One row per user: the settings that follow a person between devices. */
export type RemotePreferences = {
  user_id: string
  display_name?: unknown
  currency?: unknown
  accent_color?: string | null
  skip_confirm?: unknown
  theme?: string | null
  budget_rollover?: unknown
  daily_nudge?: unknown
  forecast_settings?: unknown
  forecast_floor?: unknown
  trend_settings?: unknown
  year_plan?: unknown
  smart_logging?: unknown
  payday_plan?: unknown
  updated_at?: string
}

/** A tombstone the AFTER DELETE trigger writes (014). */
export type RemoteDeletion = {
  id?: string
  user_id?: string
  table_name: string
  row_key?: string | null
  deleted_at?: string
}
