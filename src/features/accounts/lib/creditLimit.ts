import type { Account } from '@/types'

/** A card may run a little past its limit, on fees and interest. This far past it, a figure is probably wrong. */
export const FAR_OVER = 1.2

/**
 * How far over its limit a card is, once that is far enough to look like a
 * mistake; 0 otherwise. Banks turn a charge away long before this, so it is
 * more often a payment that was never logged than money really owed.
 *
 * @param owed  getCreditStatus's currentBalance
 */
export function farOverLimit(account: Partial<Account> | null | undefined, owed: number): number {
  const limit = account?.creditLimit ?? 0
  if (account?.type !== 'credit' || !(limit > 0) || !(owed > limit * FAR_OVER)) return 0
  return owed - limit
}
