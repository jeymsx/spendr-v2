/**
 * Monthly limits, all of them on one page.
 */
import { useState, useMemo } from 'react'

import db from '@/db/db'
import { rollsOver, monthKey, planLimitSave } from '@/features/budget/lib/rollover'
import CategoryTile from '@/features/categories/components/CategoryTile'
import DiscardSheet from '@/shared/components/DiscardSheet'
import SubPage from '@/shared/components/SubPage'
import { useBack } from '@/shared/hooks/useBack'
import { useLeaveGuard } from '@/shared/hooks/useBackGuard'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { baseSymbol } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler, numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import EmptyState from '@/shared/ui/EmptyState'

import type { Category } from '@/types'

/**
 * The limit editor, at /settings/budgets.
 *
 * What is typed is held here until Save, the carry-over buttons too: one page,
 * one moment of saving.
 *
 * Reached from "Edit limits" on the Budget page, so back normally means back
 * to that page. The fallback is /budget rather than / for the case where this
 * URL was opened directly: this screen is part of the Budget page, and landing
 * on it from a deep link should leave you inside that, not on the dashboard.
 */
export function BudgetsPage() {
  const back = useBack('/budget')
  const { showToast } = useToast()
  const [localBudgets, setLocalBudgets] = useState<Record<string, string>>({})
  /* Pending too, and that is the fix. The carry toggle used to write straight
     to the database while every other control on this page waited for Save -
     so it looked broken: you tapped it, it lit up, and the button underneath
     stayed grey as though nothing had happened. One page, one moment of
     saving. */
  const [localRollover, setLocalRollover] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  /* No transactions query any more. This screen read EVERY transaction in the
     database to colour a progress bar and print a "spent" figure under each
     row - both of which the Budget page shows already, and this screen now
     hangs off that page. Setting a limit is the one job here. */
  const categories = useLiveQuery(() => db.categories.toArray(), [])
  /* The default a category with no opinion of its own falls back to. */
  const meta = useLiveQuery(() => db.meta.toArray(), [], [])
  const globalRollover = useMemo(
    () => ((meta ?? []).find(m => m.key === 'budgetRollover')?.value ?? false) as boolean,
    [meta],
  )
  const thisMonth = monthKey(new Date())

  const expenseCats = useMemo(
    () =>
      (categories ?? [])
        .filter(c => c.type === 'expense')
        .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999) || a.name.localeCompare(b.name)),
    [categories],
  )

  /* What the carry flag reads as right now: the pending value if one was
     tapped, otherwise whatever the category resolves to against the global
     default. One place, so the button and the save agree. */
  const carriesOver = (cat: Category) =>
    Object.prototype.hasOwnProperty.call(localRollover, cat.id!)
      ? localRollover[cat.id!]
      : rollsOver(cat, globalRollover)

  const hasPendingChanges = useMemo(() => {
    const budgetsMoved = Object.entries(localBudgets).some(([id, str]) => {
      const cat = (categories ?? []).find(c => String(c.id) === String(id))
      return cat && parseMoney(str) !== (cat.budget ?? 0)
    })
    const carryMoved = Object.entries(localRollover).some(([id, on]) => {
      const cat = (categories ?? []).find(c => String(c.id) === String(id))
      return cat && on !== rollsOver(cat, globalRollover)
    })
    return budgetsMoved || carryMoved
  }, [localBudgets, localRollover, categories, globalRollover])

  const close = () => {
    setLocalBudgets({})
    setLocalRollover({})
    back()
  }

  // The page asks before limits you typed are thrown away (shared/hooks/useBackGuard.ts).
  const leaveGuard = useLeaveGuard(hasPendingChanges && !saving, close)

  function handleLocalChange(catId: number, str: string) {
    setLocalBudgets(prev => ({ ...prev, [catId]: str }))
  }

  async function saveAll() {
    setSaving(true)
    try {
      /* One patch per category, worked out in features/budget/lib/rollover.ts: the limit, the
         carry flag and the month the carry starts from, together. They were
         two writes that each had to guess what the other would do, and the
         second skipped whenever the state the button showed equalled the
         global switch's - so a category that was only rolling by default
         could never be given a start month from here. The button now opts a
         category in or out explicitly, whatever the switch says.
         An empty field is no limit: parseMoney('') is 0, and 0 is how "no
         limit" has always been stored. */
      const budgets: Record<string, number> = {}
      for (const [id, str] of Object.entries(localBudgets)) budgets[id] = parseMoney(str) || 0
      const plan = planLimitSave({
        categories: categories ?? [],
        budgets,
        carry: localRollover,
        globalDefault: globalRollover,
        month: thisMonth,
      })
      await db.transaction('rw', db.categories, async () => {
        for (const { id, patch } of plan) await db.categories.update(id, patch)
      })
      setLocalBudgets({})
      setLocalRollover({})
      leaveGuard.leave(close)
    } catch (e) {
      console.error('[BudgetsPage] save failed:', e)
      showToast('Could not save the limits. Try again.', 'error')
    } finally {
      setSaving(false)
    }
  }

  /* One inset card of rows, not a stack of cards that change shape when you
     tap them. Each row is a label and a field, which is what setting a number
     is; the glyph keeps the category recognisable at a glance.

     No summary card at the top either: this screen hangs off the Budget page,
     which opens with the same figure in its gauge. */
  const listBody = (
    <>
      <Card surface="list" clip className="mx-5 mb-6">
        {categories === undefined ? null : expenseCats.length === 0 ? (
          <EmptyState size="sm" art="tiles" title="No expense categories yet" />
        ) : (
          expenseCats.map((cat, i) => {
            /* The field's text: whatever has been typed, else the saved
                   limit, and an empty string for zero - a category with no
                   limit shows the placeholder rather than "0", because 0 is
                   not a limit anyone set. */
            const localStr = localBudgets[cat.id!]
            const saved = cat.budget ?? 0
            const text =
              localStr !== undefined ? (localStr === '0' ? '' : localStr) : saved > 0 ? numToMoneyStr(saved) : ''
            const isDirty = localStr !== undefined && (parseMoney(localStr) || 0) !== saved

            return (
              /* A <label>, so the whole row is the field's target: tapping
                     anywhere on it - the glyph, the name, the empty space -
                     puts the caret in the amount, which is how a row like this
                     behaves on this platform. */
              <label
                key={cat.id}
                className={[
                  'flex items-center gap-3 px-4 h-16 cursor-text',
                  i > 0 ? 'border-t border-slate-100 dark:border-white/[0.06]' : '',
                  isDirty ? 'bg-primary/[0.04] dark:bg-primary/[0.07]' : '',
                ].join(' ')}
              >
                <CategoryTile cat={cat} size={36} glyph={19} emoji="📦" />

                <span className="flex-1 min-w-0 text-sm font-semibold text-slate-800 dark:text-white truncate">
                  {cat.name}
                </span>

                {/* Sign and number are one unit with a hair of space, not
                        two items in the row's 12px rhythm. The sign appears
                        only once there is a number for it to belong to; in
                        front of the placeholder it reads as a value of
                        nothing. */}
                <span className="flex items-baseline gap-1 shrink-0">
                  {text !== '' && (
                    <span className="text-sm font-medium text-slate-400 dark:text-slate-500">{baseSymbol()}</span>
                  )}
                  {/* Sized in `ch` from its own contents, so the field is
                        exactly as wide as the number and the peso sign sits
                        against it. A fixed width right-aligns the digits but
                        strands the sign at the far end of the box. `ch` is
                        exact here because the figures are tabular. */}
                  <input
                    type="text"
                    inputMode="decimal"
                    value={text}
                    onChange={moneyChangeHandler(str => handleLocalChange(cat.id!, str))}
                    placeholder="No limit"
                    aria-label={`${cat.name} monthly limit`}
                    style={{ width: text ? `${text.length + 0.5}ch` : '7.5ch' }}
                    className="shrink-0 bg-transparent text-right outline-none
                        text-sm font-semibold tabular-nums
                        text-slate-800 dark:text-white
                        placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-600"
                  />
                </span>

                {/* Outside the <label>, so tapping it toggles rather than
                        putting the caret in the amount. Only offered once
                        there is a limit: carrying nothing forward is nothing.

                        Stamps rolloverFrom on the way ON so the carry starts
                        here rather than crediting every unspent peso back to
                        whenever the category was created. */}
                {saved > 0 && (
                  <button
                    type="button"
                    onClick={e => {
                      e.preventDefault()
                      setLocalRollover(prev => ({ ...prev, [cat.id!]: !carriesOver(cat) }))
                    }}
                    aria-pressed={carriesOver(cat)}
                    aria-label={`Carry ${cat.name} over`}
                    title="Carry unspent, and overspending, into next month"
                    className={[
                      'shrink-0 w-8 h-8 rounded-full flex items-center justify-center tap-44 [--tap-gap:6px]',
                      'transition-colors',
                      carriesOver(cat)
                        ? 'bg-primary/[0.12] text-primary dark:bg-primary/[0.18]'
                        : 'text-slate-300 dark:text-slate-600 active:bg-slate-100 dark:active:bg-white/[0.06]',
                    ].join(' ')}
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="17 1 21 5 17 9" />
                      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                      <polyline points="7 23 3 19 7 15" />
                      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                    </svg>
                  </button>
                )}
              </label>
            )
          })
        )}
      </Card>

      {/* The ⟲ toggle's full meaning, said once where the decision is
                made. Settings carries the same switch as a global default, but
                its sublabel truncates at 200px, so the half that can REDUCE a
                limit would never have been readable there. */}
      {expenseCats.some(c => (c.budget ?? 0) > 0) && (
        <p className="mx-5 -mt-4 mb-6 text-12 leading-snug text-slate-500 dark:text-slate-400">
          {/* The button's own glyph, not a lookalike character. "⟲"
                    renders as a different arrow in most faces, so the note
                    would be pointing at a control the reader cannot find. */}
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="inline-block -mt-px mr-1"
            aria-hidden="true"
          >
            <polyline points="17 1 21 5 17 9" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
          carries a category over: what you did not spend is added to next month, and what you went over by is taken off
          it.
        </p>
      )}
    </>
  )

  /* No line under the title: the rows are fields, so you tap one and type. */
  return (
    <SubPage title="Budget limits" onBack={leaveGuard.tryLeave}>
      <div className="pt-4">{listBody}</div>
      <div className="px-5 -mt-3">
        <Button block size="lg" onClick={saveAll} disabled={!hasPendingChanges} loading={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
      <DiscardSheet open={leaveGuard.asking} onKeep={leaveGuard.keep} onDiscard={leaveGuard.discard} />
    </SubPage>
  )
}
