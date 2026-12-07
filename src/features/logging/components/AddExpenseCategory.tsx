import CategoryRail from '@/features/categories/components/CategoryRail'
import { guessLabel } from '@/features/logging/hooks/useCategoryGuess'
import { IconChevronRight } from '@/shared/components/Icons'
import { fieldFrame } from '@/shared/ui/Field'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { CategoryGuess } from '@/features/logging/hooks/useCategoryGuess'
import type { Category } from '@/types'

/** One leg of a purchase split across categories. */
export interface SplitLeg {
  category: string
  amount: number
}

export interface AddExpenseCategoryProps {
  catError: boolean
  category: Category | null
  guessed: boolean
  guess: CategoryGuess | null
  splitLegs: SplitLeg[] | null
  setDivideOpen: (open: boolean) => void
  categories: Category[] | undefined
  setCategory: (cat: Category | null) => void
  setCatChosen: (chosen: boolean) => void
  setCatError: (error: boolean) => void
  amount: number
  isInstallment: boolean
  isEdit: boolean
  divideSummary: string | null
}

/** The expense form's category: one row that opens the picker, and the suggestion beside it. Part of ../AddExpense.tsx. */
export default function AddExpenseCategory({
  catError,
  category,
  guessed,
  guess,
  splitLegs,
  setDivideOpen,
  categories,
  setCategory,
  setCatChosen,
  setCatError,
  amount,
  isInstallment,
  isEdit,
  divideSummary,
}: AddExpenseCategoryProps) {
  return (
    <>
      {/* ── Category ──
          A row you swipe, not a field that opens a sheet. The sheet was
          three interactions for one choice - tap the field, tap the
          category, watch it dismiss - and it covered the amount you had
          just typed while you made it. See features/categories/components/CategoryRail.tsx.

          The error moved up beside the label: the rail has no empty box to
          put "Required" inside, and next to the heading is where it is
          legible without shifting the tiles. */}
      <div>
        <div className="flex items-baseline gap-2">
          <SectionLabel>Category</SectionLabel>
          {catError && !category && (
            <p className="text-xs font-medium text-red-500 dark:text-red-400 mb-1.5">Pick one</p>
          )}
          {guessed && <p className="text-xs text-slate-400 dark:text-slate-500 mb-1.5">{guessLabel(guess)}</p>}
        </div>
        {splitLegs ? (
          /* Once it is split there is no single category to highlight, so
             the rail would be lying. The legs replace it. */
          <button
            type="button"
            onClick={() => setDivideOpen(true)}
            className={`${fieldFrame()} press press-fade w-full text-left active:bg-slate-50 dark:active:bg-primary/[0.12]`}
          >
            <span className="flex-1 min-w-0">
              <span className="block text-11 text-slate-400 dark:text-slate-500">Split {splitLegs.length} ways</span>
              <span className="block text-sm font-medium text-slate-800 dark:text-white truncate">
                {splitLegs.map(l => l.category).join(' · ')}
              </span>
            </span>
            <span className="shrink-0 text-slate-300 dark:text-slate-600" aria-hidden="true">
              <IconChevronRight />
            </span>
          </button>
        ) : (
          <CategoryRail
            categories={categories ?? []}
            selected={category}
            onSelect={(cat: Category) => {
              setCategory(cat)
              setCatChosen(true)
              setCatError(false)
            }}
          />
        )}

        {/* ONE row, not five controls.
       
            Splitting across categories and owing part of it to somebody are
            both real, and both belong to a minority of expenses - so they
            get a door rather than a permanent residence on a form whose job
            is amount, category, account, done. */}
        {amount > 0 && !isInstallment && !isEdit && (
          <button
            type="button"
            onClick={() => setDivideOpen(true)}
            className="mt-2 w-full flex items-center gap-2 py-2 px-1 rounded-2xl text-left
              active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
          >
            <span className="flex-1 min-w-0 text-xs font-semibold text-primary">
              {divideSummary ?? 'Split it, or share it with someone'}
            </span>
            <span className="shrink-0 text-slate-300 dark:text-slate-600" aria-hidden="true">
              <IconChevronRight />
            </span>
          </button>
        )}
      </div>
    </>
  )
}
