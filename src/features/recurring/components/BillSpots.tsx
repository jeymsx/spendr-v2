import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

import db from '@/db/db'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { billFormQuery, spotBills } from '@/features/recurring/lib/billSpots'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { fmt } from '@/shared/lib/money/money'
import { CATEGORY_FALLBACK } from '@/shared/lib/tones'
import { toDateInput } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { BillSpot } from '@/features/recurring/lib/billSpots'
import type { Category, MetaRow, Recurring, Transaction } from '@/types'

/** meta: the spotted bills you said are not bills, by key. */
export const DISMISSED_BILLS_KEY = 'dismissedBills'

/**
 * "Spotted in your history": bills the ledger already shows that Recurring
 * does not have (features/recurring/lib/billSpots.ts), each one tap from being added - the form
 * opens filled in with the name, a typical amount, the day and the account -
 * or from being told it is not a bill, which it then never suggests again.
 *
 * Renders nothing when there is nothing to suggest, so the page is exactly
 * as it was for anyone whose bills are all set up.
 */
export interface BillSpotsProps {
  transactions: Transaction[]
  recurring: Recurring[]
  categories: Category[]
  className?: string
}

/** The meta row that lists them. */
type DismissedRow = MetaRow<string[]>

export default function BillSpots({ transactions, recurring, categories, className = '' }: BillSpotsProps) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const dismissed = useLiveQuery(
    async () => ((await db.meta.get(DISMISSED_BILLS_KEY)) as DismissedRow | undefined)?.value ?? [],
    [],
    null,
  )
  const spots = useMemo(
    () => (dismissed ? spotBills({ transactions, recurring, dismissed }) : []),
    [transactions, recurring, dismissed],
  )
  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])
  if (!spots.length) return null

  const keep = async (key: string, change: (keys: string[]) => string[]) => {
    const now = ((await db.meta.get(DISMISSED_BILLS_KEY)) as DismissedRow | undefined)?.value ?? []
    await db.meta.put({ key: DISMISSED_BILLS_KEY, value: change(now).slice(-200), updatedAt: new Date().toISOString() })
  }
  /* Never suggested again - so with an Undo, as found pay has "Count it":
     a mis-tap was otherwise for good, with nowhere to bring it back. */
  const notABill = async (s: Pick<BillSpot, 'key' | 'name'>) => {
    await keep(s.key, keys => [...new Set([...keys, s.key])])
    showToast(`${s.name} won't be suggested again`, 'success', {
      actionLabel: 'Undo',
      onAction: () => keep(s.key, keys => keys.filter(k => k !== s.key)),
    })
  }

  return (
    <section className={className}>
      <SectionLabel inset="gutter" gap="tight">
        Spotted in your history
      </SectionLabel>
      <div className="px-5">
        <Card clip>
          {spots.map((s, i) => {
            const cat = s.category ? catMap[s.category] : null
            return (
              <div key={s.key}>
                {i > 0 && <Divider inset="glyph" />}
                <div className="flex gap-3 px-4 py-3.5">
                  <span
                    className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center"
                    style={{ backgroundColor: (cat?.color ?? CATEGORY_FALLBACK) + '1f' }}
                    aria-hidden="true"
                  >
                    <CategoryGlyph cat={cat} size={17} emoji="🧾" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <p className="flex-1 min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-white">
                        {s.name}
                      </p>
                      <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        {fmt(s.amount)}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {s.label}
                      {s.account ? ` · ${s.account}` : ''}
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <Button
                        size="xs"
                        variant="tint"
                        className="px-3.5"
                        onClick={() => navigate(`/recurring/new?${billFormQuery(s, toDateInput)}`)}
                      >
                        Add to Recurring
                      </Button>
                      <Button size="xs" variant="quiet" className="px-3" onClick={() => notABill(s)}>
                        Not a bill
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </Card>
      </div>
    </section>
  )
}
