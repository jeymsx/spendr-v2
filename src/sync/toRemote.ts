/** Dexie rows to Supabase rows: the ledger, accounts, categories, debts, recurring. Part of sync/sync.ts. */

import { openingOf } from '@/features/accounts/lib/balance'

import type {
  Account,
  Category,
  Debt,
  Recurring,
  Transaction,
  RemoteAccount,
  RemoteCategory,
  RemoteDebt,
  RemoteRecurring,
  RemoteTransaction,
} from '@/types'

// ── Row mapping: Dexie → Supabase ─────────────────────────────────────────────

/* ── The row mappers are exported for tests ──────────────────────────────────
   Every one of them is pure: a record in, a record out, no clock beyond a
   fallback timestamp and no database. They are also where the two schemas
   disagree - Dexie keys a one-sided entry on `account` and Supabase keys
   everything on from_account/to_account - and that asymmetry is invisible
   until a transfer comes back from a pull pointing the wrong way.

   Nothing else imports them. The export exists so sync.test.ts can. */

/**
 * A transaction as the other devices are told of it the moment it is saved
 * (sync/liveShare.ts): the row the cloud will hold, so applyRemoteTransaction
 * takes it as it takes one from the stream, with this device's own stamp where
 * the cloud's is not written yet. The cloud's replaces it a moment later.
 */
export function toShareRow(r: Transaction, userId: string): RemoteTransaction {
  return { ...toSupabaseRow(r, userId), updated_at: r.updatedAt }
}

export function toSupabaseRow(r: Transaction, userId: string): RemoteTransaction {
  const type = r.type
  /* local_id is always null here and filled by the caller; the return type
     says it may be a number, so the literal does not narrow it to null. */
  return {
    user_id: userId,
    local_id: null,
    tx_id: r.txId ?? null,
    type,
    transaction_date: r.date,
    description: r.description,
    category: r.category,
    // Dexie uses `account` for expense/inflow and fromAccount/toAccount for transfer.
    // Supabase uses from_account/to_account for all types.
    from_account: type === 'expense' ? (r.account ?? null) : type === 'transfer' ? (r.fromAccount ?? null) : null,
    to_account: type === 'inflow' ? (r.account ?? null) : type === 'transfer' ? (r.toAccount ?? null) : null,
    amount: r.amount,
    /* Both are plain properties with no Dexie index, the same shape
       installmentId uses. They DO cross to Supabase, unlike installmentId,
       because losing them costs more than a lookup: a refund with no
       refundOf still nets correctly - it is a negative amount and every sum
       adds - but the "Refunded 500 of 2,400" line and the refundable cap
       both go, and split legs stop reading as one purchase. */
    refund_of: r.refundOf ?? null,
    split_id: r.splitId ?? null,
    /* What this row settled, so deleting it anywhere puts the debt back.
       See 013 - keyed on the debts' stable ids, never on local_id. */
    settles: r.settles ?? null,
    credit_sync_id: r.creditSyncId ?? null,
    /* Which bill wrote this charge. 017 - and unlike recurringId beside it,
       this one is portable, so a bill's history survives a new device. */
    recurring_sync_id: r.recurringSyncId ?? null,
    // 035: the due date a bill's charge paid, so every device can tell it is paid (db/bills.ts).
    recurring_prev_date: r.recurringPrevDate ?? null,
    /* 018. What the amount is IN, and what it was worth in the ledger's
       currency on the day - priced once, at write time, because re-deriving
       a past figure at today's rate rewrites a month you had closed. Null on
       every row written before the column existed, which reads as "the
       ledger's own currency, at parity" and is true of all of them. */
    currency: r.currency ?? null,
    base_amount: r.baseAmount ?? null,
    base_currency: r.baseCurrency ?? null,
    /* 019. What ARRIVED at the destination of a transfer between two
       currencies, and in which one. Null on every other row - a same-currency
       transfer lands as `amount` - see features/transactions/lib/transferLegs.ts. */
    to_amount: r.toAmount ?? null,
    to_currency: r.toCurrency ?? null,
    /* 023. A row the app wrote to move a balance rather than money you earned
       or spent - 'correction' or 'value'. See features/transactions/lib/flows.ts. Null on every
       other row. */
    adjust: r.adjust ?? null,
    // 041. The words it is tagged with, and whether its trip stays out of the limits.
    tags: r.tags?.length ? r.tags : null,
    outside_limits: r.outsideLimits ? true : null,
    synced: true,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

export function accountToRow(r: Account, userId: string): RemoteAccount {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    name: r.name,
    type: r.type,
    role: r.role ?? null,
    balance: r.balance,
    /* 033. What the account opened with; every device works the balance out
       from it and its own ledger (db/balances.ts reconcileBalances), so the
       balance above is only the sender's view of it. */
    // A card opens at nothing (features/accounts/lib/balance.ts openingOf).
    opening_balance: openingOf(r),
    currency: r.currency,
    credit_limit: r.creditLimit ?? null,
    statement_date: r.statementDate ?? null,
    due_date: r.dueDate ?? null,
    cutoff_date: r.cutoffDate ?? null,
    minimum_payment: r.minimumPayment ?? null,
    interest_rate: r.interestRate ?? null,
    late_fee: r.lateFee ?? null,
    color: r.color,
    qr_image: r.qrImage ?? null,
    parent_name: r.parentName ?? null,
    /* 045. Left out, not sent as null, by a device that has never heard whether
       there is one: a version from before banks read the row without it, and
       its first edit after updating would clear what another device had said. */
    ...(r.bank !== undefined ? { bank: r.bank } : {}),
    // Optional: see OPTIONAL_ACCOUNT_COLS below. Dropped and retried if the
    // remote table has not had migration 005 applied yet.
    design: r.design ?? null,
    custom_color: r.customColor ?? null,
    sort_order: r.sort_order ?? 0,
    /* 023. An investment's kind, what had gone into it before Spendr was
       keeping track, and the day its value was last confirmed - see
       features/accounts/lib/investments.ts. Null on everything else. */
    kind: r.kind ?? null,
    invested_start: r.investedStart ?? null,
    valued_at: r.valuedAt ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

export function categoryToRow(r: Category, userId: string): RemoteCategory {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    name: r.name,
    icon: r.icon,
    color: r.color,
    type: r.type,
    budget: r.budget,
    sort_order: r.sort_order ?? 0,
    /* 032. Whether this category carries its unspent budget into the next
       month - true, false, or null for "follow the setting for all of them" -
       and the month it started carrying from (features/budget/lib/rollover.ts). Until 032 has
       run the push leaves both out and retries (OPTIONAL_COLS), so they stay
       on the device that set them. */
    rollover: r.rollover ?? null,
    rollover_from: r.rolloverFrom ?? null,
    past_limits: r.pastLimits ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

export function debtToRow(r: Debt, userId: string): RemoteDebt {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    local_id: r.id,
    name: r.name,
    contact: r.contact ?? null,
    amount: r.amount,
    amount_paid: r.amountPaid ?? 0,
    due_date: r.dueDate ?? null,
    type: r.type,
    notes: r.notes ?? null,
    created_at: r.createdAt ?? null,
    /* A receivable opened by a shared expense remembers which purchase it
       came from and which category to credit when it settles. See 009. */
    source_tx_id: r.sourceTxId ?? null,
    source_category: r.sourceCategory ?? null,
    /* Filed away rather than deleted. See 012. */
    archived_at: r.archivedAt ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

export function recurringToRow(r: Recurring, userId: string): RemoteRecurring {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    local_id: r.id,
    name: r.name,
    amount: r.amount,
    category: r.category,
    account: r.account,
    frequency: r.frequency,
    next_date: r.nextDate,
    active: r.active,
    split: r.split ?? null,
    /* 023. 'inflow' for income that arrives on a schedule - a salary. Null is
       a bill, which is every row written before the column existed. */
    type: r.type ?? null,
    /* 032. The day of the month a monthly, quarterly or yearly bill falls on,
       so one due on the 31st does not drift to the 28th the first time a
       short month rolls it forward. Null for a bill that has none, which is
       every row written before the column existed. */
    due_day: r.dueDay ?? null,
    // 039. Where a recurring transfer goes; null for a bill or pay.
    to_account: r.toAccount ?? null,
    // 039. The two days of a twice-a-month item; null is the 15th and the last day.
    semi_days: r.semiDays ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}
