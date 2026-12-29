/**
 * The shapes stored in Dexie, declared once.
 *
 * ── Why so many fields are optional ──
 *
 * Because they genuinely are. These records have been written by ten versions
 * of this app; a transaction from v1 has no `txId`, an account from before v6
 * has no `parentName`, and a row that came back from Supabase has whatever
 * the remote column set was that week. Declaring those required would not
 * make them present - it would only make the checker lie, and a checker that
 * lies gets ignored.
 *
 * Required means "every code path that writes this row writes this field, and
 * every reader may assume it". Everything else is optional and the readers
 * are expected to cope, which is what they already do.
 *
 * ── Why there are no index signatures ──
 *
 * Every field a row can carry is named here, so a misspelt property is a type
 * error rather than an `undefined` at runtime. A field that is new to a table
 * is added here first, with a line on where it comes from.
 */

/** 0 or 1, never a boolean: IndexedDB will not key a boolean, so a record
 *  written `synced: false` fell out of its own index. See db/db.ts. Declared as
 *  a number rather than that literal union, because rows predating
 *  normalizeSyncedFlags carry whatever they carry and the readers cope. */
export type SyncedFlag = number

/** A ledger entry. The only table that grows without bound. */
export interface Transaction {
  id?: number
  /** A UUID minted at creation. Supabase upserts on it, so it is the identity
   *  that survives a round trip; rows predating it have none. */
  txId?: string
  type: 'expense' | 'inflow' | 'transfer' | (string & {})
  amount: number
  date: string
  description?: string
  category?: string | null
  /** The account a one-sided entry hits. Transfers use from/to instead. */
  account?: string | null
  payment?: string | null
  fromAccount?: string | null
  toAccount?: string | null
  synced?: SyncedFlag
  updatedAt?: string
  /** Set when a bill posted this charge, with the date the bill was due
   *  before it advanced - which is what lets an undo put the bill back. */
  recurringId?: number
  recurringPrevDate?: string
  /** The bill's syncId, which survives a round trip where its local id does not. */
  recurringSyncId?: string | null
  /** Groups the two halves of a transfer, and a fee with its parent. */
  groupId?: string
  /** The txId of the expense this row refunds. */
  refundOf?: string | null
  /** Shared by the rows a split expense made. */
  splitId?: string | null
  /** What a settlement paid off each debt (db/tx/settle.ts), so deleting it
   *  can take the payments back off. A list, never a string: the readers
   *  test it with Array.isArray. */
  settles?: SettlePart[] | null
  /** The credit account (by syncId) a payment or charge belongs to. */
  creditSyncId?: string | null
  /** The local id of the credit row a settlement's overpayment opened. */
  creditDebtId?: number
  /** Shared by every month of an installment plan (features/transactions/lib/installments.ts). */
  installmentId?: string | null
  /** A balance adjustment rather than real money moving; what kind. */
  adjust?: string
  /** 018. What `amount` is denominated in - the account's currency when the
   *  row was written. Absent on every row predating the column, and absent
   *  reads as the ledger's own currency. */
  currency?: string | null
  /** `amount` priced in `baseCurrency` on the day, so a closed month does not
   *  move when the rate does. Absent means "the same as amount". */
  baseAmount?: number | null
  baseCurrency?: string | null
  /** 019. A transfer between two currencies: what ARRIVED, in the
   *  destination's currency, and which currency that is. Absent on every
   *  other row, and absent means the destination moved by `amount`. See
   *  features/transactions/lib/transferLegs.ts. */
  toAmount?: number | null
  toCurrency?: string | null
  /** Set on a card's finance charge when it is logged, so it is still known
   *  as one after its category is changed. See features/accounts/lib/financeCharge.ts. */
  financeCharge?: boolean
  /** 041. Words that group entries across categories, as shared/lib/tagWords.ts
   *  spells them. Null or absent for none. See features/tags/lib/tags.ts. */
  tags?: string[] | null
  /** 041. Set on spending that belongs to a trip kept out of the monthly
   *  limits. Worked out from its tags by db/tags.ts, never by hand; read
   *  through isLimitSpend (features/transactions/lib/flows.ts). */
  outsideLimits?: boolean | null
}

/** One debt's share of a settlement: keyed on syncId, with the local id only
 *  as a fast path, and how much the payment moved on it. */
export interface SettlePart {
  syncId: string | null
  id?: number
  delta: number
  /** On a card payment: the txId of the charge it was for, in place of a debt
   *  (features/accounts/lib/paidFor.ts). */
  txId?: string
}

/** A wallet, bank account, e-wallet or credit card. */
export interface Account {
  id?: number
  syncId?: string
  name: string
  type: 'cash' | 'bank' | 'ewallet' | 'savings' | 'credit' | (string & {})
  role?: string | null
  /** What it holds now: `opening` plus every transaction's move on it
   *  (db/balances.ts reconcileBalances). */
  balance?: number
  /** The balance the cloud last received, so an unchanged one is not sent again. */
  balanceSent?: number
  /** What it held before any transaction here: the part of the balance the
   *  ledger does not explain. Synced as opening_balance (033). */
  opening?: number | null
  currency?: string
  color?: string
  /** Credit only; null on every asset account. */
  creditLimit?: number | null
  statementDate?: number | null
  dueDate?: number | null
  cutoffDate?: number | null
  minimumPayment?: number | null
  /** Monthly interest rate as a percentage; 3 means 3%/month. Optional -
   *  a card without one is never offered a finance-charge estimate. */
  interestRate?: number | null
  /** Flat late fee in pesos, capped at the minimum due when applied. */
  lateFee?: number | null
  qrImage?: string | null
  /** Names a parent account, so sub-accounts roll up. By NAME, like the rest
   *  of the schema - see the note in db.ts. */
  parentName?: string | null
  sort_order?: number
  /** The bank, wallet or company it is at (045), when that was said apart from
   *  the name. Absent or null, it is read off the name: accountBank.ts bankOf. */
  bank?: string | null
  /** The card face. Unindexed; normalizeDesign() falls back for unknown keys. */
  design?: string | null
  /** The card network mark. */
  scheme?: string | null
  customColor?: boolean
  /** What the account is for, beyond its type: an investment, say. Null on
   *  everything else, which is what buildAccountRow writes. */
  kind?: string | null
  /** An investment's amount put in, for its gain; null on everything else. */
  investedStart?: number | null
  /** When an investment's value was last set by hand; null when it never was
   *  (db/accountWrites.ts createInvestment writes that). */
  valuedAt?: string | null
  updatedAt?: string
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

/** What the ledger actually reads. Kept in step with `accounts.balance`. */
export interface BalanceRow {
  account: string
  balance: number
}

/** What a category's limit was, for the months before one it changed in. */
export interface PastLimit {
  /** The month the limit changed, 'YYYY-MM': this held until then. */
  before: string
  limit: number
}

export interface Category {
  id?: number
  syncId?: string
  name: string
  icon?: string
  color?: string
  type?: string
  /** The monthly limit, or 0/undefined for a category with none. */
  budget?: number
  /** Whether what is left of the budget carries into next month. */
  rollover?: boolean
  /** The month a carry-over was turned on, 'YYYY-MM'. */
  rolloverFrom?: string
  /** Earlier limits, so a past month keeps the one it had (features/budget/lib/rollover.ts). */
  pastLimits?: PastLimit[]
  sort_order?: number
  updatedAt?: string
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

export interface Debt {
  id?: number
  syncId?: string
  name: string
  contact?: string | null
  amount: number
  amountPaid?: number
  dueDate?: string | null
  /** Which way the money goes. */
  type: 'i_owe' | 'owed_to_me' | (string & {})
  notes?: string | null
  /** Null when the cloud's copy has none (sync/fromRemote.ts rowToDebt). */
  createdAt?: string | null
  settledAt?: string | null
  archivedAt?: string | null
  /** The purchase that opened this receivable, when it came from a shared
   *  expense - and the category to credit when it settles, so the repayment
   *  lands back where the money left instead of counting as income. */
  sourceTxId?: string | null
  sourceCategory?: string | null
  updatedAt?: string
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

/** A standing division between people, as TYPED rather than resolved, so it
 *  re-resolves against whatever the bill charges this month. See
 *  features/logging/lib/splitModes.ts resolveBillShares. */
export interface BillSplit {
  mode?: string
  /** Your own row of the split (features/logging/components/PeopleSplit.tsx writes
   *  `{ included, value }`), not a number. */
  you?: BillSplitPerson | null
  people?: BillSplitPerson[]
}

/** One person on a standing split, as typed: `value` is the field's text,
 *  or a number. */
export interface BillSplitPerson {
  name?: string | null
  value?: string | number | null
  included?: boolean
  /** The category their share is against; absent for the whole purchase. */
  category?: string | null
}

/** A bill that posts itself on a schedule. */
export interface Recurring {
  id?: number
  syncId?: string
  name: string
  amount: number
  /** 'expense' for a bill, 'inflow' for pay, 'transfer' for money moved
   *  between your own accounts; absent on rows before the column. */
  type?: string
  category?: string | null
  /** Where a bill is paid from, pay lands, or a transfer leaves. */
  account?: string | null
  /** A transfer's destination. 039; absent on every other kind. */
  toAccount?: string | null
  /** Twice a month: the two days it falls on, 1 to 31, 31 meaning the last
   *  day. Absent is the 15th and the last day. 039. */
  semiDays?: number[] | null
  frequency: string
  nextDate: string
  /** The day of the month the bill falls on, when it is pinned to one. */
  dueDay?: number | null
  active?: boolean
  split?: BillSplit | null
  updatedAt?: string
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

export interface Template {
  id?: number
  syncId?: string
  name: string
  type: string
  /** Null, like description, when the cloud's copy has none (rowToTemplate). */
  amount?: number | null
  description?: string | null
  category?: string | null
  account?: string | null
  fromAccount?: string | null
  toAccount?: string | null
  createdAt?: string
  updatedAt?: string
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

/**
 * A savings goal.
 *
 * There is no `saved` field, on purpose: progress is derived from real
 * balances every time it is read, so there is nothing to top up and nothing
 * that can drift. features/goals/lib/goals.ts explains the waterfall that splits a shared
 * balance between several goals without counting a peso twice.
 */
export interface Goal {
  id?: number
  syncId?: string
  name: string
  /** Null, like createdAt, when the cloud's copy has none (rowToGoal). */
  icon?: string | null
  target: number
  /** Funding accounts, by name. A multi-entry index, so "which goals does
   *  this account fund?" is answered straight from the index. */
  accounts?: string[]
  targetDate?: string | null
  /** Rank, in steps of GOAL_RANK_STEP. Lower fills first. */
  priority?: number
  createdAt?: string | null
  updatedAt?: string
  archivedAt?: string | null
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

/** A goal with its derived progress attached - what allocateGoals returns. */
export interface AllocatedGoal extends Goal {
  target: number
  saved: number
  remaining: number
  /** 0-100, capped. A goal with no target reports 0 rather than 100. */
  pct: number
  /** The same share, uncapped: 150 when saved is one and a half targets. */
  progress: number
  complete: boolean
  archived: boolean
  linkedCount: number
  sources: Array<{ account: string; amount: number }>
}

/** One account's side of the split. */
export interface AccountSplit {
  balance: number
  assigned: number
  unassigned: number
  goals: Array<{ goalId?: number; name: string; amount: number }>
}

export interface GoalTotals {
  target: number
  saved: number
  unassigned: number
  fundableBalance: number
  count: number
  complete: number
  unfunded: number
  pct: number
}

export interface GoalAllocation {
  goals: AllocatedGoal[]
  active: AllocatedGoal[]
  byAccount: Record<string, AccountSplit>
  totals: GoalTotals
}

/** One row per EARNED badge, keyed by the definition's own string key. */
export interface BadgeRow {
  key: string
  /** Null when neither the cloud nor this device knows the day (pullBadges). */
  earnedAt: string | null
  /** Written without a celebration: already true when first seen, or pulled
   *  from the device that earned it (sync/pullSimple.ts pullBadges). */
  silent?: boolean
  updatedAt?: string
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

/** One attempt at a challenge. See features/achievements/lib/challenges.ts. */
export interface ChallengeRow {
  id?: number
  syncId?: string
  key: string
  params?: Record<string, unknown>
  /** Local 'YYYY-MM-DD', inclusive at both ends. */
  startDay: string
  endDay: string
  status: 'active' | 'won' | 'lost' | 'quit'
  startedAt?: string | null
  finishedAt?: string | null
  updatedAt?: string
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

/** A ProseMirror document as JSON: what the notes editor reads and writes. */
export interface NoteDoc {
  type: string
  attrs?: Record<string, unknown>
  /** Read-only: a stored document is replaced whole, never edited in place.
   *  It also keeps Dexie's key-path types from following the nesting forever. */
  content?: readonly NoteDoc[]
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>
  text?: string
}

/** A note (features/notes/lib/notes.ts): its document, and what is read off it on save. */
export interface NoteRow {
  id?: number
  syncId?: string
  /** The editor's document. */
  doc: NoteDoc
  /** Its first line, for the list. */
  title: string
  /** All of it as plain text, for the list's second line and for search. */
  text: string
  pinned?: boolean
  createdAt?: string | null
  /** When its words last changed. */
  editedAt?: string | null
  /** In Recently deleted since; null when it is not. */
  deletedAt?: string | null
  updatedAt?: string
  synced?: SyncedFlag
  /** Set once the note has been on the server at least once. */
  pushed?: boolean
  /** The syncId of the folder it is filed in; none when it is not (features/notes/lib/notes.ts). */
  folder?: string | null
  /** Its tags, lower case, without the #. */
  tags?: string[]
}

/** A folder of notes (features/notes/lib/notes.ts). */
export interface NoteFolderRow {
  id?: number
  syncId?: string
  name: string
  createdAt?: string | null
  updatedAt?: string
  synced?: SyncedFlag
  /** The updatedAt the cloud and this device last agreed on: a row whose
   *  updatedAt is not this is unsent (sync/pushTable.ts isUnsent). */
  syncedAt?: string
}

export type WishStatus = 'waiting' | 'bought' | 'skipped' | 'saving'

/** Something wanted, parked to cool off before it is bought (features/wishlist/lib/wishes.ts). */
export interface WishRow {
  id?: number
  syncId?: string
  name: string
  /** In `currency`, the ledger's when it was made. */
  price: number
  currency?: string | null
  link?: string | null
  note?: string | null
  /** The day to ask "Still want it?", 'YYYY-MM-DD'. */
  coolUntil?: string | null
  status?: WishStatus
  decidedAt?: string | null
  /** The expense it was bought with, when bought through Add expense. */
  txId?: string | null
  /** The goal it became, when saved up for. */
  goalName?: string | null
  createdAt?: string | null
  updatedAt?: string
  syncedAt?: string
  synced?: SyncedFlag
}

/**
 * What a tag was given beyond its word: dates, a budget, or both
 * (features/tags/lib/tags.ts). A trip, a renovation, a wedding. While its
 * dates are on, new entries start with its tag.
 */
export interface TripRow {
  id?: number
  syncId?: string
  /** The tag it belongs to, as transactions.tags holds it. */
  tag: string
  /** 'YYYY-MM-DD', both or neither. */
  start?: string | null
  end?: string | null
  /** In `currency`, the ledger's when it was set. Null for none. */
  budget?: number | null
  currency?: string | null
  /** Its spending stays out of the monthly category limits. Absent reads as true. */
  outside?: boolean | null
  createdAt?: string | null
  updatedAt?: string
  syncedAt?: string
  synced?: SyncedFlag
}

/** The key-value table: seeded flags, tombstones, the user's settings. */
export interface MetaRow<V = unknown> {
  key: string
  /** Heterogeneous by design: flags, tombstone lists, settings blobs. Read
   *  through a typed helper that narrows it for its own key. */
  value?: V
  updatedAt?: string
  /** On the 'seeded' row only: when the first launch seeded the database. */
  seededAt?: string
}

/**
 * What a deletion did, for putting it back (db/tx/deleteRestore.ts).
 *
 * Ids are optional because an entry can come from another device, through
 * the sync, where a local row number means nothing.
 */
export interface DeletionJournal {
  /** Every row deleted, as it was. */
  txs: Transaction[]
  /** Debts deleted with them: a split's receivable nobody had paid into, an
   *  overpayment's credit. */
  debts: Debt[]
  /** Receivables that had money against them, and were cut loose instead. */
  unhooked: Array<{ id?: number; syncId: string | null; sourceTxId: string }>
  /** What a deleted settlement had paid off each debt. */
  paid: Array<{ id?: number; syncId: string | null; delta: number }>
}

/** One entry in Recently deleted (db/trash.ts): a deletion, kept whole. */
export interface TrashRow extends DeletionJournal {
  id?: number
  syncId?: string
  deletedAt: string
  updatedAt?: string
  /** The updatedAt the cloud last had of it (sync/sync isUnsent). */
  syncedAt?: string
  synced?: SyncedFlag
}

/** One entry in the notifications list. See features/notifications/lib/notifications.ts. */
export interface NotificationRow {
  /** The event's own id, e.g. 'budget:<category>:2026-09:80'. */
  id: string
  kind: string
  /** When the event happened, as an ISO instant. */
  at: string
  title: string
  body: string
  /** Where tapping it goes; null for an action handled in place. */
  url: string | null
  /** 0 or 1, never a boolean - IndexedDB will not index a boolean. */
  read: number
}
