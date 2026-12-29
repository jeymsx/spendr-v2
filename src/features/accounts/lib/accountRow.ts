/** Form values to an accounts row, and creating one. Part of the account form (../AccountForm.tsx). */

import { openingFor } from '@/db/balances'
import db from '@/db/db'
import { getBaseCurrency } from '@/shared/lib/money/money'
import { parseMoney } from '@/shared/lib/money/moneyInput'

import type { Account } from '@/types'

// ── Account form sheet ─────────────────────────────────────────────────────────

/** Whether this is the desktop layout (src/web), which marks <html> with `web`. */
export const onDesktop = () => typeof document !== 'undefined' && document.documentElement.classList.contains('web')

/** A typed due day, held to a day a month can have; null when there is none. */
const dayOfMonth = (v: string | number | null | undefined) => {
  const n = parseInt(String(v ?? ''))
  return n >= 1 ? Math.min(31, n) : null
}

/**
 * Form values to an accounts row.
 *
 * Exported because two screens create accounts now - this sheet and the
 * /accounts/new page - and they must not drift on the details that are easy
 * to get subtly wrong: that a credit card forces role 'credit', that every
 * non-credit account nulls all five credit fields rather than storing zeroes,
 * and that an empty network is null and not ''.
 *
 * The currency is a parameter rather than the literal 'PHP' it was for the
 * app's whole life. It falls back to the LEDGER's currency and not to the
 * peso: somebody whose ledger is in dollars adding a plain cash account
 * means a dollar one, and making them say so on every account would be the
 * same hardcoding with an extra step.
 */
/** What the two account forms hand buildAccountRow: the fields as typed. */
export interface AccountRowInput {
  name?: string | null
  type: string
  role?: string | null
  color?: string
  creditLimit?: string | number | null
  statementDay?: string | number | null
  dueDay?: string | number | null
  cutoffDay?: string | number | null
  minPayment?: string | number | null
  interestRate: string
  lateFee?: string | number | null
  qrImage?: string | null
  parentName?: string | null
  /** The bank it is at; left out, the row does not mention one (accountBank.ts bankToSave). */
  bank?: string | null
  scheme?: string | null
  design?: string | null
  customColor?: boolean
  currency?: string
  kind?: string | null
  investedStart?: string | number | null
}

export function buildAccountRow({
  name,
  type,
  role,
  color,
  creditLimit,
  statementDay,
  dueDay,
  cutoffDay,
  minPayment,
  interestRate,
  lateFee,
  qrImage = null,
  parentName = null,
  bank,
  scheme = '',
  design,
  customColor,
  currency = getBaseCurrency(),
  kind = null,
  investedStart = null,
}: AccountRowInput): Account {
  const isCredit = type === 'credit'
  /* A loan borrows three of a card's columns rather than adding its own -
     the monthly payment, the due day and the monthly rate. See features/accounts/lib/loans.ts. */
  const isLoan = type === 'loan'
  const isInvestment = type === 'investment'
  return {
    name: String(name ?? '').trim(),
    type,
    role: isCredit ? 'credit' : isLoan ? 'loan' : isInvestment ? 'invested' : role,
    color,
    currency,
    creditLimit: isCredit ? parseMoney(creditLimit) || 0 : null,
    statementDate: isCredit ? dayOfMonth(statementDay) : null,
    // A day of the month: "45" is a typo for a day that exists, not a date to store.
    dueDate: isCredit || isLoan ? dayOfMonth(dueDay) : null,
    cutoffDate: isCredit ? dayOfMonth(cutoffDay) : null,
    minimumPayment: isCredit || isLoan ? parseMoney(minPayment) || 0 : null,
    /* What the bank charges for paying late. Both optional: a card carrying
       neither cannot be estimated for, and financeCharge.ts says so rather
       than showing a confident zero. Null on an asset account, like every
       other credit-only column. */
    interestRate: isCredit || isLoan ? parseFloat(interestRate) || null : null,
    lateFee: isCredit ? parseMoney(lateFee) || 0 : null,
    /* An investment's kind, and what had gone into it before it was added
       here - the start of "Paid in". Null on everything else. */
    kind: isInvestment ? kind || 'other' : null,
    investedStart: isInvestment ? parseMoney(investedStart ?? '') || 0 : null,
    qrImage: qrImage ?? null,
    updatedAt: new Date().toISOString(),
    parentName: parentName ?? null,
    // Unindexed on purpose: nothing queries by network, so this needed no
    // db.version() bump.
    scheme: scheme || null,
    // Same - unindexed, no version bump. Spread conditionally rather than
    // written as `design: design ?? null`, because this row is also the patch
    // for db.accounts.update() when editing: an explicit key would overwrite
    // a chosen design with null every time the edit form saved, and the
    // account form has no design field to put back.
    ...(design ? { design } : {}),
    // The same: an account that has never said its bank is not made to by an unrelated edit.
    ...(bank === undefined ? {} : { bank: bank || null }),
    // Same conditional spread, same reason: this row doubles as the patch for
    // db.accounts.update() when editing, and the edit form has no colour-
    // override field - an explicit key would clear the flag on every save.
    ...(customColor === undefined ? {} : { customColor: !!customColor }),
  }
}

/**
 * Inserts a new account and its balance record together. The `balances` table
 * is what the ledger reads, so writing one without the other leaves an
 * account that exists but has no balance.
 */
export async function createAccount(row: Account, balance: number) {
  const opening = Number.isFinite(balance) ? balance : 0
  await db.transaction('rw', [db.accounts, db.balances, db.transactions], async () => {
    // What it opens with, which its balance is worked out from from now on (db/balances.ts).
    await db.accounts.add({ ...row, balance: opening, opening: await openingFor(row.name, opening, row.currency) })
    await db.balances.put({ account: row.name, balance: opening })
  })
}
