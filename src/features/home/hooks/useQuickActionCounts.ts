import { useMemo } from 'react'

import { quickActionCounts } from '@/features/home/components/Shared'

type CountsInput = NonNullable<Parameters<typeof quickActionCounts>[0]>

/**
 * What is waiting for you behind Goals, Debts and Bills.
 *
 * One rule decides every one of these: a badge may only count things you
 * can DO something about, and doing it has to make the badge go away. A
 * count that cannot be cleared is not a notification, it is decoration -
 * and after a week of being ignored it trains you to ignore the real ones.
 *
 * So each is a definition that closes:
 *
 *   Bills  - a charge whose date has arrived and has not been posted.
 *            "Post now" clears it. Due TOMORROW is deliberately not
 *            counted: there is nothing to do about it yet, and a badge that
 *            lights up for something you cannot action is noise.
 *   Debts  - a settlement date that has passed with money still outstanding.
 *            Recording the payment clears it. Both directions count; being
 *            owed money past its date is equally something to chase.
 *   Goals  - a goal whose target the real balance has already reached.
 *            Archiving or spending it clears it, and until you do, money is
 *            sitting there having quietly finished its job.
 * @param input The rows and rates quickActionCounts reads; a missing table counts as empty.
 */
export default function useQuickActionCounts({
  recurring,
  debts,
  goalRows,
  accounts,
  wishRows,
  baseCurrency,
  rates,
}: {
  recurring: CountsInput['recurring']
  debts: CountsInput['debts']
  goalRows: CountsInput['goals']
  accounts: CountsInput['accounts']
  wishRows: CountsInput['wishes']
  baseCurrency: string
  rates: CountsInput['rates']
}) {
  return useMemo(
    () =>
      quickActionCounts({
        recurring: recurring ?? [],
        debts: debts ?? [],
        goals: goalRows ?? [],
        accounts: accounts ?? [],
        wishes: wishRows ?? [],
        base: baseCurrency,
        rates,
      }),
    [recurring, debts, goalRows, accounts, wishRows, baseCurrency, rates],
  )
}
