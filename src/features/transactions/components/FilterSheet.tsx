import BrandMark from '@/features/accounts/components/BrandMark'
import BrandWatermark from '@/features/accounts/components/BrandWatermark'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'
import { interestCarried, unfoldLoanPayment } from '@/features/accounts/lib/loans'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import CategoryRail from '@/features/categories/components/CategoryRail'
import { planFactor } from '@/features/transactions/lib/installments'
import { DATE_OPTS, canRecategorize, txRowTone, fmtTime } from '@/features/transactions/lib/shared'
import { txGlyphCat, txRowWords, planWords } from '@/features/transactions/lib/txRow'
import { fmt } from '@/shared/lib/money/money'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'

import { AmountRangeFilter } from './AmountRange'
import { DateRow } from './QuickFilter'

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
      /* Heavier than a plain scrim because the panel is glass, and glass
         needs something soft behind it - see TxDetailSheet, where black/45
         left the list legible straight through the card. */
      scrim={55}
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
          <button onClick={onClear} className="text-xs font-semibold text-red-500 dark:text-red-400 active:opacity-60">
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
          {/* A fixed three-column grid, not flex-wrap. Five chips wrapped
              to 3 + 2, leaving "Custom…" adrift on a half-empty row - the
              orphan. Here the last chip stretches across the columns the
              row has left over, so both rows are full and every chip is the
              same height. The remainder test generalises: five options span
              two, six span none, seven span one. */}
          <div className="grid grid-cols-3 gap-2">
            {DATE_OPTS.map((o, i) => {
              const rem = DATE_OPTS.length % 3
              const isLast = i === DATE_OPTS.length - 1
              const span = isLast && rem === 2 ? 'col-span-2' : ''
              return (
                <button
                  key={o.value}
                  onClick={() => setDateRange(o.value)}
                  className={[
                    'py-2.5 rounded-xl text-xs font-semibold press press-chip',
                    span,
                    dateRange === o.value
                      ? 'bg-primary text-on-primary'
                      : 'bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-400',
                  ].join(' ')}
                >
                  {o.label}
                </button>
              )
            })}
          </div>
          {/* One card, two rows. They were two full-width date fields each
              under its own caption - four elements to express one range, in
              the only web-form-looking corner of the app. */}
          {dateRange === 'custom' && (
            <Card surface="recessed" clip className="mt-3">
              <DateRow label="Start date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} />
              <DateRow label="End date" value={customTo} onChange={e => setCustomTo(e.target.value)} isLast />
            </Card>
          )}
        </div>

        {/* Account */}
        {(accounts ?? []).length > 0 && (
          <div>
            <SectionLabel>Account{accountFilters.length > 0 ? ` · ${accountFilters.length}` : ''}</SectionLabel>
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
                    <span className="block text-12 font-semibold leading-tight truncate w-full">{a.name}</span>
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
export function TxRow<T extends TxRowRow>({ tx: row, catMap, onClick, onCategory }: TxRowProps<T>) {
  const tx = unfoldLoanPayment(row)
  // String(): the key a missing category was always looked up under.
  const cat = catMap[String(tx.category)]
  // A transfer, a loan payment or a correction has a tile of its own (features/transactions/lib/txRow).
  const glyph = txGlyphCat(tx, catMap)
  const { cls, sign, magnitude: own, currency } = txRowTone(tx)
  // An installment plan's purchase: its whole price (features/transactions/lib/installments).
  const magnitude = own * planFactor(row) + interestCarried(row)
  const plan = planWords(row)
  const tile = (
    <div
      className="cat-tile w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
      style={{ '--cat-color': glyph?.color ?? '#64748b' } as React.CSSProperties}
    >
      <CategoryGlyph cat={glyph} size={20} emoji="💸" />
    </div>
  )

  if (onCategory && canRecategorize(tx)) {
    /* The pressed tint belongs to the whole row, tile included - row-press in
       index.css draws it on this wrapper when the body is pressed. On the
       body button alone it stopped short of the tile, a highlight with a
       bite out of it. */
    return (
      <div className="row-press flex items-stretch">
        <button
          type="button"
          onClick={() => onCategory(tx)}
          aria-label={`Change category${(cat?.name ?? tx.category) ? `, now ${cat?.name ?? tx.category}` : ''}`}
          className="press shrink-0 flex items-center pl-4 py-3 [--press-scale:0.92]"
        >
          {tile}
        </button>
        <button
          type="button"
          onClick={() => onClick(tx)}
          className="row-main press press-fade flex-1 min-w-0 flex items-center gap-3 pl-3 pr-4 py-3 text-left"
        >
          <RowBody tx={tx} cat={cat} cls={cls} sign={sign} magnitude={magnitude} currency={currency} plan={plan} />
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => onClick(tx)}
      /* press-fade: the tint comes in fast and fades out slowly - index.css. */
      className="press press-fade w-full flex items-center gap-3 px-4 py-3 text-left
        active:bg-slate-50 dark:active:bg-white/[0.04]"
    >
      {tile}
      <RowBody tx={tx} cat={cat} cls={cls} sign={sign} magnitude={magnitude} currency={currency} plan={plan} />
    </button>
  )
}

interface RowBodyProps {
  tx: TxRowRow
  cat: Category | undefined
  cls: string
  sign: string
  magnitude: number
  currency: string
  plan?: ReturnType<typeof planWords>
}

/** A row's words and figure: what it was, where from, how much, when. */
function RowBody({ tx, cat, cls, sign, magnitude, currency, plan = null }: RowBodyProps) {
  const words = txRowWords(tx, cat)
  // A plan's purchase: its name, and its term where its kind would be.
  const title = plan?.title ?? words.title
  const { where } = words
  const kind = plan ? `${fmt(plan.each, currency)} × ${plan.count}` : words.kind
  return (
    <>
      <div className="flex-1 min-w-0">
        <p className="text-13 font-semibold text-slate-800 dark:text-slate-100 truncate leading-snug">{title}</p>
        <p className="text-11 text-slate-500 dark:text-slate-400 truncate mt-0.5">
          {/* One tone, a space either side of the dot - as Home's Recent has it. */}
          {where}
          {kind ? ` · ${kind}` : ''}
        </p>
      </div>

      <div className="text-right shrink-0">
        <p className={`text-13 font-bold tabular-nums ${cls}`}>
          {sign}
          {fmt(magnitude, currency)}
        </p>
        <p className="text-10 text-slate-500 dark:text-slate-400 mt-0.5">{fmtTime(tx.date)}</p>
      </div>
    </>
  )
}
