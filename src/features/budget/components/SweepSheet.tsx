import { useEffect, useMemo, useState } from 'react'

import AccountPickerSheet, { AccountChip } from '@/features/accounts/components/AccountPickerSheet'
import { isLiquid } from '@/features/accounts/lib/accountMeta'
import CategoryTile from '@/features/categories/components/CategoryTile'
import { IconChevronRight } from '@/shared/components/Icons'
import { useAccountChoice } from '@/shared/hooks/usePaymentDefaults'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import Button from '@/shared/ui/Button'
import Divider from '@/shared/ui/Divider'
import Sheet from '@/shared/ui/Sheet'

import type { SweepRow } from '@/features/budget/lib/rollover'
import type { Account, Goal } from '@/types'

/** What a sweep moves, from where, to where, and which goal it is for. */
export interface SweepRequest {
  amount: number
  from: Account
  to: Account
  goal: Goal
}

/**
 * Last month's leftovers, moved somewhere they count.
 *
 * ── Why this exists beside rollover, rather than instead of it ──
 *
 * Rollover keeps an underspend inside the budget: next month's Groceries
 * limit is bigger. That suits someone running envelopes. It does not suit
 * someone who wants a fresh limit every month and would rather the leftover
 * became savings, which is a different thing entirely - and the one people
 * usually mean when they say "if I did not spend it, I want to keep it".
 *
 * So the two are exclusive by construction: features/budget/lib/rollover.ts leaves a category
 * whose carry has already taken last month's leftover out of `sweepable`,
 * because that leftover has been kept and moving it again would move the same
 * money twice. (A category that rolls but only started this month kept
 * nothing, and is still offered.)
 *
 * ── It moves real money ──
 *
 * A sweep is a transfer, not a number written into a budget. The leftover was
 * never a pot - it was money that stayed in your spending account - so the
 * only way to turn it into savings is to put it there. That also means it
 * shows up in the ledger, funds the goal through the same balances every
 * other goal reads, and can be undone by deleting one transaction.
 */
export interface SweepSheetProps {
  open: boolean
  onClose: () => void
  rows?: SweepRow[]
  total?: number
  monthLabel: string
  goals?: Goal[]
  accounts?: Account[]
  onSweep: (sweep: SweepRequest) => void
  saving?: boolean
}

export default function SweepSheet({
  open,
  onClose,
  rows = [],
  total = 0,
  monthLabel,
  goals = [],
  accounts = [],
  onSweep,
  saving = false,
}: SweepSheetProps) {
  const [goal, setGoal] = useState<Goal | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)

  /* A goal that names no funding account cannot receive anything, so it is
     not offered - picking it would be a dead end with no way to say why. The
     same for one funded only in another currency: leftovers are in the
     ledger's, and would land as that many dollars. */
  const base = useBaseCurrency()
  const inBase = useMemo(() => accounts.filter(a => currencyOfAccountName(a.name) === base), [accounts, base])
  const fundable = useMemo(
    () => goals.filter(g => !g.archivedAt && inBase.some(a => g.accounts?.includes(a.name))),
    [goals, inBase],
  )

  const target = useMemo(() => {
    const names = goal?.accounts ?? []
    return names.map(n => inBase.find(a => a.name === n)).find(Boolean) ?? null
  }, [goal, inBase])

  const spendable = useMemo(() => inBase.filter(a => isLiquid(a) && a.name !== target?.name), [inBase, target])
  const [from, setFrom] = useAccountChoice(open, spendable)

  /* The first goal, until another is chosen. Never back to the first after
     that: choosing one changes where the money can come from, and starting
     over on that change put the first goal back at once. */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGoal(was => (open ? (fundable.find(g => g.id === was?.id) ?? fundable[0] ?? null) : null))
  }, [open, fundable])

  const ready = !!goal && !!target && !!from && total > 0 && !saving && from.name !== target.name

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        z={130}
        scrim={55}
        dismissible={!saving}
        title="Keep what's left"
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
              Not this time
            </Button>
            <Button
              className="flex-[1.6]"
              onClick={() => onSweep({ amount: total, from: from!, to: target!, goal: goal! })}
              disabled={!ready}
            >
              {saving ? 'Moving…' : `Move ${fmt(total)}`}
            </Button>
          </div>
        }
      >
        <div className="pb-1">
          <p className="text-13 leading-snug text-slate-500 dark:text-slate-400">
            You came in under on {rows.length} categor{rows.length === 1 ? 'y' : 'ies'}
            {' in'} {monthLabel}.
          </p>

          <div className="mt-4 mb-5">
            {rows.map((r, i) => (
              <div key={r.name}>
                {i > 0 && <Divider />}
                <div className="flex items-center gap-3 py-2.5">
                  <CategoryTile cat={r} size={32} glyph={15} emoji="📦" />
                  <span className="flex-1 min-w-0 text-13 font-medium text-slate-700 dark:text-slate-200 truncate">
                    {r.name}
                  </span>
                  <span className="text-13 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {fmt(r.left)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {fundable.length === 0 ? (
            <p className="text-12 text-amber-600 dark:text-amber-400">
              You need a goal with a funding account before this can go anywhere.
            </p>
          ) : (
            <>
              {/* One row per goal rather than a picker sheet: there are rarely
                  more than a handful, and a sheet over a sheet has no clear
                  way back. */}
              {fundable.map(g => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={[
                    'w-full flex items-center gap-3 py-2.5 px-3 -mx-1 mb-1 rounded-2xl text-left',
                    'transition-colors',
                    goal?.id === g.id
                      ? 'bg-primary/[0.08] dark:bg-primary/[0.14]'
                      : 'active:bg-slate-50 dark:active:bg-white/[0.04]',
                  ].join(' ')}
                >
                  <span className="text-18 shrink-0" aria-hidden="true">
                    {g.icon ?? '🎯'}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-14 font-semibold text-slate-800 dark:text-white truncate">
                      {g.name}
                    </span>
                    <span className="block text-11 text-slate-400 dark:text-slate-500 truncate">
                      Funded by {(g.accounts ?? []).join(', ')}
                    </span>
                  </span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="w-full flex items-center gap-3 mt-2 py-2 -mx-1 px-1 rounded-2xl
                  active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
              >
                {from ? <AccountChip acct={from} size="sm" /> : null}
                <span className="flex-1 min-w-0 text-left">
                  <span className="block text-11 text-slate-400 dark:text-slate-500">Moving from</span>
                  <span className="block text-14 font-semibold text-slate-800 dark:text-white truncate">
                    {from?.name ?? 'Choose an account'}
                  </span>
                </span>
                <span className="text-slate-300 dark:text-slate-600 shrink-0" aria-hidden="true">
                  <IconChevronRight />
                </span>
              </button>
            </>
          )}
        </div>
      </Sheet>

      <AccountPickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        accounts={spendable}
        selected={from}
        onSelect={setFrom}
      />
    </>
  )
}
