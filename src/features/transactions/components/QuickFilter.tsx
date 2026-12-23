import { TYPE_OPTS } from '@/features/transactions/lib/shared'
import FadeScroller from '@/shared/components/FadeScroller'

// ── Quick type filter (always visible) ────────────────────────────────────────

/**
 * Filter, then the four types, as chips that fit their own words.
 *
 * It was a segmented control stretched across the full width, so every label
 * got exactly a quarter of the screen whether it was "All" or "Transfer" -
 * "All" sat in 87px of empty box. A chip is the width of what it says; that
 * is the whole idea of a chip, and it is why a row of them reads as a set of
 * options rather than as a table.
 *
 * Filter joins them at the front rather than living as an icon in the header.
 * It does the same job - narrowing the list - so it belongs with the things
 * that narrow the list, and the header is left with the one control that
 * changes the VIEW rather than the contents.
 *
 * The row scrolls sideways, so a fifth type or a longer label costs nothing.
 */

/* Drawn 32px tall, touched at 44: the hit area reaches 6px above and below,
   into padding the row keeps for it, and 4px to each side, so neighbours 8px
   apart meet rather than overlap. */
export const CHIP =
  'relative hit-slop [--hit-y:-6px] [--hit-x:-4px] ' +
  'shrink-0 flex items-center gap-1.5 h-8 px-3.5 rounded-full ' +
  'text-xs font-semibold border press press-chip'

/* seg-active rather than text-primary: the accent on its own 10% tint is
   about 2.6:1, under what small bold text needs (see .seg-active). */
export const CHIP_ON =
  'bg-primary/[0.10] dark:bg-primary/[0.12] ' +
  'border-primary/30 dark:border-primary/[0.25] seg-active [--seg-color:var(--color-primary)]'

export const CHIP_OFF =
  'bg-white dark:bg-primary/[0.07] ' +
  'border-slate-200/80 dark:border-primary/[0.14] ' +
  'text-slate-500 dark:text-slate-400 ' +
  'shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:shadow-[inset_0_1px_0_rgba(var(--color-primary-rgb),0.08)]'

export interface QuickTypeFilterProps {
  typeFilter: string
  setTypeFilter: (value: string) => void
  onOpenFilters: () => void
  activeFilterCount: number
}

export function QuickTypeFilter({ typeFilter, setTypeFilter, onOpenFilters, activeFilterCount }: QuickTypeFilterProps) {
  return (
    <FadeScroller axis="x" className="flex items-center gap-2 px-5 -mt-1.5 mb-1.5 pt-1.5 pb-2">
      <button onClick={onOpenFilters} className={`${CHIP} ${activeFilterCount > 0 ? CHIP_ON : CHIP_OFF}`}>
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="8" y1="12" x2="16" y2="12" />
          <line x1="11" y1="18" x2="13" y2="18" />
        </svg>
        Filter
        {activeFilterCount > 0 && (
          <span
            className="min-w-[16px] h-4 px-1 rounded-full bg-primary text-on-primary
            text-10 font-bold flex items-center justify-center tabular-nums"
          >
            {activeFilterCount}
          </span>
        )}
      </button>

      {/* A hairline between the action and the selection. They sit in one row
          because they do one job, but tapping Filter opens a sheet and tapping
          Expense changes the list underneath - worth a beat between them. */}
      <span className="shrink-0 w-px h-4 bg-slate-200 dark:bg-white/[0.10]" aria-hidden="true" />

      {TYPE_OPTS.map(o => (
        <button
          key={o.value}
          onClick={() => setTypeFilter(o.value)}
          aria-pressed={typeFilter === o.value}
          className={`${CHIP} ${typeFilter === o.value ? CHIP_ON : CHIP_OFF}`}
        >
          {o.label}
        </button>
      ))}
    </FadeScroller>
  )
}
