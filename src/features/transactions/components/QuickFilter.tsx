import { TYPE_OPTS } from '@/features/transactions/lib/shared'
import FadeScroller from '@/shared/components/FadeScroller'
import Chip from '@/shared/ui/Chip'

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

export interface QuickTypeFilterProps {
  typeFilter: string
  setTypeFilter: (value: string) => void
  onOpenFilters: () => void
  activeFilterCount: number
}

export function QuickTypeFilter({ typeFilter, setTypeFilter, onOpenFilters, activeFilterCount }: QuickTypeFilterProps) {
  return (
    <FadeScroller axis="x" className="flex items-center gap-2 px-5 -mt-1.5 mb-1.5 pt-1.5 pb-2">
      <Chip size="sm" on={activeFilterCount > 0} onClick={onOpenFilters} aria-pressed={undefined}>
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
            className="min-w-4 h-4 px-1 rounded-full bg-on-primary text-primary
            text-10 font-bold flex items-center justify-center tabular-nums"
          >
            {activeFilterCount}
          </span>
        )}
      </Chip>

      {/* A hairline between the action and the selection. They sit in one row
          because they do one job, but tapping Filter opens a sheet and tapping
          Expense changes the list underneath - worth a beat between them. */}
      <span className="shrink-0 w-px h-4 bg-slate-200 dark:bg-white/[0.10]" aria-hidden="true" />

      {TYPE_OPTS.map(o => (
        <Chip key={o.value} size="sm" on={typeFilter === o.value} onClick={() => setTypeFilter(o.value)}>
          {o.label}
        </Chip>
      ))}
    </FadeScroller>
  )
}
