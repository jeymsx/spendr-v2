/**
 * A transfer's fee, and how to find it.
 *
 * The transfer form writes a fee as its own expense - under Transfer Fee, on
 * the account the money left, at the same moment as the transfer - so the
 * fee counts as spending and the transfer stays a move between your own
 * accounts. Nothing on either row pointed at the other, and nothing needs
 * to: the category, the account and the moment are the link. That is what
 * lets a transfer take its fee with it when it is deleted, and move it when
 * it is re-routed, for every fee ever saved rather than only new ones.
 *
 * The moment is compared as an instant, not as text: a row that has been
 * round the server comes back as "+00:00" where the other still says "Z".
 */

import type { Transaction } from '../types'

/** The category a transfer's fee is filed under. */
export const TRANSFER_FEE = 'Transfer Fee'

export function isFeeOf(row: Transaction | null | undefined, transfer: Transaction | null | undefined) {
  if (!row || !transfer || transfer.type !== 'transfer') return false
  if (row.type !== 'expense' || row.category !== TRANSFER_FEE) return false
  if (!row.account || row.account !== transfer.fromAccount) return false
  const a = Date.parse(row.date)
  const b = Date.parse(transfer.date)
  return Number.isFinite(a) && a === b
}

/** The fee a transfer was saved with, or null. */
export function feeOf(transfer: Transaction | null | undefined, all: Transaction[] | null = []) {
  if (!transfer || transfer.type !== 'transfer') return null
  return (all ?? []).find(r => isFeeOf(r, transfer)) ?? null
}

/** What the form calls a fee: "Transfer fee · BPI → GCash". */
export const feeDescription = (from: string, to: string) => `Transfer fee · ${from} → ${to}`

/** Whether a fee still says what the form wrote, so it may be rewritten. */
export const isFormFeeDescription = (d: string | null | undefined) => !d || /^Transfer fee · /.test(String(d))
