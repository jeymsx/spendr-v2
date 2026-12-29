import { isInstallmentRow } from '@/features/transactions/lib/installments'

import { statementFor } from './creditBills'

import type { PaidFor } from './paidFor'
import type { Account, Transaction } from '@/types'

/** An installment month not billed yet, which a payment can be made for now. */
export interface PayableMonth {
  txId: string
  name: string
  /** What is left of it, after anything already paid for it. */
  amount: number
  /** When its bill has to be paid (none without a due day). */
  due: Date | null
}

const EPS = 0.005

/**
 * The installment months a payment can be for, soonest first. Only those not
 * billed yet: one on the closed statement is paid with the statement.
 *
 * @param status  what getCreditStatus returns
 */
export function payableMonths(
  card: Partial<Account> | null | undefined,
  status:
    { nextCharges?: Array<Partial<Transaction>>; paidFor?: Map<Partial<Transaction>, PaidFor> } | null | undefined,
): PayableMonth[] {
  const paid = new Map<string, number>()
  for (const p of status?.paidFor?.values() ?? []) paid.set(p.txId, (paid.get(p.txId) ?? 0) + p.amount)
  return (status?.nextCharges ?? [])
    .filter(t => t.type === 'expense' && !!t.txId && isInstallmentRow(t))
    .sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')))
    .map(t => ({
      txId: t.txId!,
      name: t.description ?? 'Installment',
      amount: Math.round(((t.amount ?? 0) - (paid.get(t.txId!) ?? 0)) * 100) / 100,
      due: statementFor(card, new Date(t.date!)).due,
    }))
    .filter(m => m.amount > EPS)
}
