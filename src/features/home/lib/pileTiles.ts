import type { NetWorthBreakdown } from '@/features/insights/lib/netWorth'

/** One of the wallet's piles: a figure and what it is. */
export interface PileTile {
  key: string
  label: string
  value: number
  note: string
}

/**
 * The wallet's piles, in two halves of three: what you have, and what you
 * owe. Six tiles at once made a two-row table of the one card that is meant
 * to be read at a glance, so the wallet shows one half and a switch flips
 * it. Spending, Savings and Credit always - they are what everybody has -
 * and the rest only once there is something in them, so a ledger with no
 * investment never grows a tile reading ₱0.00 for one. Debts - money
 * between you and other people - sits with what you owe even when the net
 * is in your favour; its note says which way it runs.
 * @param breakdown The net worth's piles.
 * @param side Which half the wallet shows.
 */
export function pileTilesFor(breakdown: NetWorthBreakdown, side: 'have' | 'owe'): PileTile[] {
  const haveTiles = [
    { key: 'spending', label: 'Spending', value: breakdown.spending, note: 'Cash, wallets' },
    { key: 'savings', label: 'Savings', value: breakdown.savings, note: 'Banks, deposits' },
    breakdown.has.invested && {
      key: 'invested',
      label: 'Investments',
      value: breakdown.invested,
      note: 'At last value',
    },
  ].filter((t): t is PileTile => Boolean(t))
  const oweTiles = [
    {
      key: 'credit',
      label: 'Credit',
      value: breakdown.credit,
      note: breakdown.credit > 0 ? 'Outstanding' : 'Paid off',
    },
    breakdown.has.loans && {
      key: 'loans',
      label: 'Loans',
      value: breakdown.loans,
      note: breakdown.loans > 0.005 ? 'Left to pay' : 'Paid off',
    },
    breakdown.has.people && {
      key: 'people',
      label: 'Debts',
      value: Math.abs(breakdown.people),
      note: breakdown.people >= 0 ? 'Owed to you' : 'You owe',
    },
  ].filter((t): t is PileTile => Boolean(t))
  return side === 'owe' ? oweTiles : haveTiles
}
