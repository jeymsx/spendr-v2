import { fmt } from '@/features/accounts/components/Accounts'
import { farOverLimit } from '@/features/accounts/lib/creditLimit'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'

import type { Account } from '@/types'

export interface AccountDetailOverLimitProps {
  account: Account
  /** What the card owes now. */
  owed: number
  onEdit: () => void
}

/** A card so far over its limit that the figure is probably wrong. Part of ../AccountDetail.tsx. */
export default function AccountDetailOverLimit({ account, owed, onEdit }: AccountDetailOverLimitProps) {
  const over = farOverLimit(account, owed)
  if (!over) return null
  return (
    <section className="px-5 mt-5">
      <Card padding="md" className="border border-red-200 dark:border-red-500/30">
        <p className="text-13 font-semibold text-red-500 dark:text-red-400 tabular-nums">
          {fmt(over, account.currency)} over its limit
        </p>
        <p className="mt-1.5 text-13 text-pretty text-slate-500 dark:text-slate-400">
          If your bank says you owe less, a payment may be missing here.
        </p>
        <Button variant="tint" size="sm" className="mt-3 px-4" onClick={onEdit}>
          Correct it
        </Button>
      </Card>
    </section>
  )
}
