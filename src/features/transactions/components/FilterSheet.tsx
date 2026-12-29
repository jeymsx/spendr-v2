import BrandMark from '@/features/accounts/components/BrandMark'
import BrandWatermark from '@/features/accounts/components/BrandWatermark'
import { accountLabel } from '@/features/accounts/lib/accountBank'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'
import { interestCarried, unfoldLoanPayment } from '@/features/accounts/lib/loans'
import CategoryRail from '@/features/categories/components/CategoryRail'
import CategoryTile from '@/features/categories/components/CategoryTile'
import { planFactor } from '@/features/transactions/lib/installments'
import { DATE_OPTS, canRecategorize, txRowTone, fmtTime } from '@/features/transactions/lib/shared'
import { txGlyphCat, txRowWords, planWords } from '@/features/transactions/lib/txRow'
import { fmt } from '@/shared/lib/money/money'
import Button from '@/shared/ui/Button'
import Chip from '@/shared/ui/Chip'
import ListRow from '@/shared/ui/ListRow'
import RangeCalendar from '@/shared/ui/RangeCalendar'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'

import { AmountRangeFilter } from './AmountRange'
import PickTick from './PickTick'

import type { PlanTx } from '@/features/transactions/lib/installments'
import type { Account, Category } from '@/types'

/** A row as a list hands it over: maybe a plan's purchase (features/transactions/lib/installments
 *  foldPlans), maybe a loan payment folded with its interest (features/accounts/lib/loans). */
export type TxRowRow = PlanTx & { loanInterest?: PlanTx | null }

type Setter<T> = React.Dispatch<React.SetStateAction<T>>

export interface FilterModalProps {
  open: boolean
  onClose: () => void
  typeFilter: string
  dateRange: string
  setDateRange: Setter<string>
  customFrom: string
  setCustomFrom: Setter<string>
  customTo: string
  setCustomTo: Setter<string>
  accountFilters: string[]
  setAccountFilters: Setter<string[]>
  categoryFilter: string | null
  setCategoryFilter: Setter<string | null>
  /** The tags there are, most used first; with none, the filter is not offered. */
  tags: string[]
  tagFilter: string | null
  setTagFilter: Setter<string | null>
  amountMin: number | null
  setAmountMin: Setter<number | null>
  amountMax: number | null
  setAmountMax: Setter<number | null>
  accounts: Account[] | null | undefined
  categories: Category[] | null | undefined
  allTxs: ReadonlyArray<{ amount?: number | null }> | null | undefined
  activeCount: number
  onClear: () => void
  filteredCount: number
}

// ── Filter sheet ───────────────────────────────────────────────────────────────

export function FilterModal({
  open,
  onClose,
  typeFilter,
  dateRange,
  setDateRange,
  customFrom,
  setCustomFrom,
  customTo,
  setCustomTo,
  accountFilters,
  setAccountFilters,
  categoryFilter,
  setCategoryFilter,
  tags,
  tagFilter,
  setTagFilter,
  amountMin,
  setAmountMin,
  amountMax,
  setAmountMax,
  accounts,
  categories,
  allTxs,
  activeCount,
  onClear,
  filteredCount,
}: FilterModalProps) {
  // Show all categories (deduped by name), optionally narrowed to the selected type
  const catOpts = Object.values(
    (categories ?? [])
      .filter(c => c.type !== 'transfer' && (typeFilter === 'all' || c.type === typeFilter || !c.type))
      .reduce<Record<string, Category>>((map, c) => {
        map[c.name] = map[c.name] ?? c
        return map
      }, {}),
  )

  /* Sheet owns the overlay, the panel, the grab handle, the 86dvh cap, the
     scroll lock, Escape, the focus trap, the dialog role and the exit
     animation. Its body is a FadeScroller already, so the hand-rolled one
     that used to wrap this content is gone - it was here because the plain
     overflow clip sliced the first row of account cards straight through
     under the header, which is the thing FadeScroller exists to fix.

     "Show N transactions" is the pinned `footer`: it was the last thing in a
     column that scrolled, so on a short screen it sat below the fold. "Clear
     all" rides the title row as `titleAction`, and "Done" is gone - the
     scrim, Escape and the handle all dismiss a sheet now.

     The panel used to float on an inset with its own rounded corners and no
     handle, on the grounds that a floating card has no bottom edge to drag.
     Asking for a height docks it (see the prop's note in Sheet), so the edge
     is back and so is the handle. */
  return (
    <Sheet
      open={open}
      onClose={onClose}
      maxHeight="86dvh"
      title={
        <span className="flex items-center gap-2">
          Filters
          {activeCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-10 font-bold text-on-primary">
              {activeCount}
            </span>
          )}
        </span>
      }
      titleAction={
        activeCount > 0 && (
          <button
            onClick={onClear}
            className="relative hit-slop text-13 font-semibold text-slate-500 dark:text-slate-400 press press-fade active:opacity-60"
          >
            Clear all
          </button>
        )
      }
      footer={
        <Button size="lg" block onClick={onClose}>
          Show {filteredCount} {filteredCount === 1 ? 'transaction' : 'transactions'}
        </Button>
      }
    >
      <div className="flex flex-col gap-6 pb-4">
        {/* Amount range */}
        <div>
          <SectionLabel>Amount range</SectionLabel>
          <AmountRangeFilter
            allTxs={allTxs}
            amountMin={amountMin}
            amountMax={amountMax}
            onAmountMin={setAmountMin}
            onAmountMax={setAmountMax}
          />
        </div>

        {/* Date range */}
        <div>
          <SectionLabel>Date range</SectionLabel>
          <div className="flex flex-wrap gap-2">
            {DATE_OPTS.map(o => (
              <Chip key={o.value} on={dateRange === o.value} onClick={() => setDateRange(o.value)}>
                {o.label}
              </Chip>
            ))}
          </div>
          {dateRange === 'custom' && (
            <RangeCalendar
              className="mt-4"
              value={{ from: customFrom, to: customTo }}
              onChange={({ from, to }) => {
                setCustomFrom(from)
                setCustomTo(to)
              }}
            />
          )}
        </div>

        {/* Account */}
        {(accounts ?? []).length > 0 && (
          <div>
            <SectionLabel>Accounts</SectionLabel>
            {/* The same card face the home carousel uses, at picker size.
                It was a stack of grey rows with a colour dot - which is a
                list of strings, when the app has spent real effort making
                each account look like the physical card in your wallet.
                Recognising GCash by its blue is faster than reading the
                word, and it is the same object in both places.

                Multi-select, because "GCash or Maya" used to be two passes
                and a mental merge. Two columns rather than three: at three
                the brand mark and the name both have to shrink past the
                point where the recognition works. */}
            <div className="grid grid-cols-2 gap-2">
              {(accounts ?? []).map(a => {
                const on = accountFilters.includes(a.name)
                const brand = accountBrand(a)
                return (
                  <button
                    key={a.id}
                    onClick={() => setAccountFilters(prev => (on ? prev.filter(n => n !== a.name) : [...prev, a.name]))}
                    aria-pressed={on}
                    data-brand={brand.key}
                    data-design={normalizeDesign(a.design)}
                    data-compact
                    className={`acct-card relative rounded-2xl px-3 pt-2.5 pb-2.5 flex flex-col
                      justify-between text-left text-white min-h-[74px] ${on ? 'ring-2 ring-primary' : ''}`}
                    style={{ '--card-from': brand.from, '--card-to': brand.to } as React.CSSProperties}
                  >
                    <BrandWatermark brand={brand} />
                    <span className="flex items-start justify-between gap-2 w-full">
                      <BrandMark mark={brand.mark} size={16} className="shrink-0 opacity-90" />
                      {/* The tick is the only thing that says "picked" other
                          than the ring, which a colourblind user may not
                          separate from the card's own edge. */}
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0
                        transition-opacity duration-quick ${on ? 'opacity-100 bg-white' : 'opacity-0'}`}
                      >
                        <svg
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-primary"
                        >
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                      </span>
                    </span>
                    <span className="block text-12 font-semibold leading-tight truncate w-full">{accountLabel(a)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Category */}
        {catOpts.length > 0 && (
          <div>
            <SectionLabel>Category</SectionLabel>
            {/* One scrollable row, the same control the add-expense form
                uses. It was a 3-column grid, which for nine categories is
                three rows of chips and the tallest block in the sheet - and
                a different way of picking a category from the one you used
                to record the transaction.

                Single-select with deselect-on-retap, so the parent does the
                toggling: the rail reports what was tapped and the filter
                decides whether that means set or clear. */}
            <CategoryRail
              categories={catOpts}
              selected={catOpts.find(c => c.name === categoryFilter) ?? null}
              onSelect={(c: Category) => setCategoryFilter(prev => (prev === c.name ? null : c.name))}
              gutter={20}
            />
          </div>
        )}

        {tags.length > 0 && typeFilter !== 'transfer' && (
          <div>
            <SectionLabel>Tag</SectionLabel>
            <div className="flex flex-wrap gap-2">
              {tags.map(t => (
                <Chip
                  key={t}
                  on={tagFilter === t}
                  onClick={() => setTagFilter(prev => (prev === t ? null : t))}
                  className="max-w-full"
                >
                  <span className="truncate">#{t}</span>
                </Chip>
              ))}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}

/** Generic so a page gets back the rows it gave, as they were. */
export interface TxRowProps<T extends TxRowRow = TxRowRow> {
  tx: T
  catMap: Record<string, Category>
  onClick: (tx: T) => void
  onCategory?: (tx: T) => void
  /** Several rows are being picked, and whether this is one: a tick takes the tile's place and a tap picks. */
  picked?: boolean
}

/**
 * One transaction in a list.
 *
 * With `onCategory`, the category's tile is a button of its own that opens
 * the category picker for this row - the one change people make most, a tap
 * from the list, without opening the transaction first. That is also what
 * makes it reachable for anyone who finds the full edit form hard to get
 * through. The rest of the row opens the transaction, as it always has.
 * Rows whose category cannot be changed here (canRecategorize) stay one
 * button.
 *
 * A loan payment folded into one row (features/accounts/lib/loans.ts foldLoanPayments) shows
 * the whole payment, and hands its handlers the transaction it stands for.
 */
export function TxRow<T extends TxRowRow>({ tx: row, catMap, onClick, onCategory, picked }: TxRowProps<T>) {
  const tx = unfoldLoanPayment(row)
  // String(): the key a missing category was always looked up under.
  const cat = catMap[String(tx.category)]
  // A transfer, a loan payment or a correction has a tile of its own (features/transactions/lib/txRow).
  const glyph = txGlyphCat(tx, catMap)
  const { cls, sign, magnitude: own, currency } = txRowTone(tx)
  // An installment plan's purchase: its whole price (features/transactions/lib/installments).
  const magnitude = own * planFactor(row) + interestCarried(row)
  const plan = planWords(row)
  const words = txRowWords(tx, cat)
  // A plan's purchase: its name, and its term where its kind would be.
  const kind = plan ? `${fmt(plan.each, currency)} × ${plan.count}` : words.kind
  const now = cat?.name ?? tx.category

  return (
    <ListRow
      onClick={() => onClick(tx)}
      tile={picked === undefined ? <CategoryTile cat={glyph} /> : <PickTick on={picked} />}
      aria-pressed={picked}
      className={picked ? 'bg-primary/[0.08] dark:bg-primary/[0.15]' : ''}
      onTile={onCategory && canRecategorize(tx) ? () => onCategory(tx) : undefined}
      tileLabel={`Change category${now ? `, now ${now}` : ''}`}
      title={plan?.title ?? words.title}
      sub={`${words.where}${kind ? ` · ${kind}` : ''}`}
      value={
        <span className={cls}>
          {sign}
          {fmt(magnitude, currency)}
        </span>
      }
      note={fmtTime(tx.date)}
    />
  )
}
