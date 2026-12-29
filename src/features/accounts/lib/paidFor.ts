import { receivedAmount } from '@/features/transactions/lib/transferLegs'

import type { Transaction } from '@/types'

/**
 * Which charge a card payment was for, when it says.
 *
 * ── Why a payment can say ──
 *
 * A payment normally goes to whatever the card asks for next: the closed
 * statement first, then each one as it closes. That is how a bank card works.
 * An installment paid off early is not like that. The issuer takes it off the
 * month you picked, so a month due in February still leaves January's bill
 * whole - and here the money for February was making January's look smaller
 * than the one there was to pay.
 *
 * So a payment can carry the charge it was for, in `settles` (a part with a
 * `txId`), and it counts on the statement that charge is billed on. Only when
 * it was made before that statement closed: after that it is an ordinary
 * payment, and its date says the same thing.
 *
 * What the card owes in all never depends on this, only which bill it is
 * taken off.
 */
export interface PaidFor {
  /** When the charge is dated, which is what puts it on a statement. */
  at: number
  /** How much of the payment is for it: never more than the charge. */
  amount: number
  /** The charge's txId. */
  txId: string
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** The charge a payment names, if it names one. */
export function chargeNamed(tx: Partial<Transaction> | null | undefined): string | null {
  if (tx?.type !== 'transfer' || !Array.isArray(tx.settles)) return null
  return tx.settles.find(p => p?.txId)?.txId ?? null
}

/**
 * Every payment on the card that names a charge still on it.
 *
 * Worked out from the rows as they are now, not from the figure stored when
 * the payment was made: a month's amount changed later to match the bill is
 * still that month, and a charge since deleted leaves an ordinary payment.
 */
export function paidForOf<T extends Partial<Transaction>>(
  name: string | undefined,
  txs: readonly T[] | null | undefined,
): Map<T, PaidFor> {
  const out = new Map<T, PaidFor>()
  const naming = (txs ?? []).filter(t => t.toAccount === name && chargeNamed(t))
  if (!name || !naming.length) return out

  const wanted = new Set(naming.map(chargeNamed))
  const left = new Map<string, { at: number; amount: number }>()
  for (const t of txs ?? []) {
    if (t.type !== 'expense' || t.account !== name || !t.txId || !wanted.has(t.txId)) continue
    const at = new Date(t.date!).getTime()
    if (Number.isFinite(at) && (t.amount ?? 0) > 0) left.set(t.txId, { at, amount: t.amount! })
  }

  // Oldest first, so two payments for one charge are never worth more than it.
  naming.sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')))
  for (const t of naming) {
    const txId = chargeNamed(t)!
    const charge = left.get(txId)
    if (!charge) continue
    const amount = round2(Math.min(receivedAmount(t), charge.amount))
    if (!(amount > 0)) continue
    charge.amount = round2(charge.amount - amount)
    out.set(t, { at: charge.at, amount, txId })
  }
  return out
}
