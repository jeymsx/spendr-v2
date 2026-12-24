import { AnimatePresence } from 'motion/react'
import { useState, useMemo, useDeferredValue } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { moveToTrash, restoreFromTrash } from '@/db/trash'
import { recategorize } from '@/db/txHelpers'
import { foldLoanPayments, unfoldLoanPayment } from '@/features/accounts/lib/loans'
import CategoryPickerSheet from '@/features/categories/components/CategoryPickerSheet'
import TagRowsSheet from '@/features/tags/components/TagRowsSheet'
import { useTagChoices } from '@/features/tags/hooks/useTagChoices'
import { usePickRows } from '@/features/transactions/hooks/usePickRows'
import { totalsByDay } from '@/features/transactions/lib/dayTotals'
import { editTransaction } from '@/features/transactions/lib/editTransaction'
import { findInstallmentGroup, isInstallmentRow, foldPlans, planFactor } from '@/features/transactions/lib/installments'
import { othersLike } from '@/features/transactions/lib/othersLike'
import { announceRefile } from '@/features/transactions/lib/refileToast'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { searchEverything, txMatches } from '@/features/transactions/lib/search'
import { inDateRange, groupByDate, PAGE_SIZE, DATE_OPTS, canRecategorize } from '@/features/transactions/lib/shared'
import { IconCheckCircle } from '@/shared/components/Icons'
import { useHold } from '@/shared/hooks/useHold'
import { newestFirst, useTable, useTables } from '@/shared/hooks/useTable'
import { currencyOfTx } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { baseSymbol } from '@/shared/lib/money/money'
import { monthOf, rangeWords } from '@/shared/lib/months'
import { toDateInput } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import Card from '@/shared/ui/Card'
import { cx } from '@/shared/ui/cx'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'
import { ListEnd, useInfiniteList } from '@/shared/ui/InfiniteList'
import { PresenceItem, RowDivider, useRowMotion } from '@/shared/ui/Presence'
import Rail from '@/shared/ui/Rail'
import SearchField from '@/shared/ui/SearchField'
import SwipeRow from '@/shared/ui/SwipeRow'
import TextButton from '@/shared/ui/TextButton'

import CalendarView from './CalendarView'
import DayHeading from './DayHeading'
import { FilterModal, TxRow } from './FilterSheet'
import FilterTag from './FilterTag'
import LedgerSkeleton from './ListSkeleton'
import PickBar from './PickBar'
import { QuickTypeFilter } from './QuickFilter'
import SearchResults from './SearchResults'
import TxDetailSheet from './TxDetailSheet'

import type { Category, Transaction } from '@/types'

// ── Page ───────────────────────────────────────────────────────────────────────

export default function Transactions() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  /* undefined until read, not [], so the first frame can tell "still loading"
     from "no transactions". Categories wait too: a row drawn before them
     has no glyph to show and swaps it in a frame later. */
  const txAll = useTables(['transactions'], rows => newestFirst(rows, 'date'))
  const accounts = useTable('accounts', [])
  const categories = useTable('categories')
  const loading = txAll === undefined || categories === undefined

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  // A list, not a name. Filtering to one account at a time meant
  // "GCash or Maya" was two passes and a mental merge.
  const [accountFilters, setAccountFilters] = useState<string[]>([])
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null)
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [dateRange, setDateRange] = useState('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)
  // Opened from a swipe on a plan's payment: straight to the delete confirmation.
  const [detailIntent, setDetailIntent] = useState<'detail' | 'delete'>('detail')
  const [quickCatTx, setQuickCatTx] = useState<Transaction | null>(null)
  const trashCount = useTable('trash')?.length ?? 0
  const [amountMin, setAmountMin] = useState<number | null>(null)
  const [amountMax, setAmountMax] = useState<number | null>(null)
  const [viewMode, setViewMode] = useState('list')
  const [calMonth, setCalMonth] = useState(() => monthOf(toDateInput(new Date())))
  const [calSelected, setCalSelected] = useState<string | null>(null)

  /* Back to the first page whenever the filters change - ui/InfiniteList
     resets on this signature in the same render, so a new filter never
     draws once with the old list's hundreds of rows. A signature rather
     than the arrays themselves: `accountFilters` is rebuilt with the same
     names in it often. */
  const filterSig = [
    search,
    typeFilter,
    accountFilters.join('\u001f'),
    categoryFilter,
    tagFilter,
    dateRange,
    customFrom,
    customTo,
    amountMin,
    amountMax,
  ].join('\u001e')

  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])

  // The filter re-scans the whole history, so let React keep the input
  // responsive and apply results a tick behind rather than blocking every
  // keystroke on a full pass.
  const wideData = useTables(['recurring', 'goals', 'debts'], (recurring, goals, debts) => ({
    recurring,
    goals,
    debts,
  }))

  const deferredSearch = useDeferredValue(search)

  const choices = useTagChoices(toDateInput(new Date()))
  const tags = useMemo(() => choices.map(c => c.tag), [choices])

  /* Everything that is not a transaction. The ledger below answers the same
     query on its own. */
  const wideHits = useMemo(
    () =>
      searchEverything(deferredSearch, {
        accounts,
        categories,
        recurring: wideData?.recurring,
        goals: wideData?.goals,
        debts: wideData?.debts,
        tags,
      }),
    [deferredSearch, accounts, categories, wideData, tags],
  )

  /* An installment plan as its purchase, once, its whole price - and its
     later payments, the card's, not listed (features/transactions/lib/installments). */
  const foldedTx = useMemo(() => foldPlans(txAll ?? []), [txAll])

  const filteredTx = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase()
    // Installments write their whole schedule up front; a charge dated beyond
    // today is committed, not spent, so it stays out of the history until then.
    const cutoff = scheduledCutoff()
    return foldedTx.filter(tx => {
      /* Unless you are searching for it.
       *
       * A charge dated beyond today is committed rather than spent, so it
       * stays out of the history - right for an installment plan, and a trap
       * for anything that lands there by accident. A date typed wrongly, or
       * corrected across a timezone boundary, put a row past the cutoff and
       * there was then no way to reach it at all: not in the list, and not by
       * searching, because this test ran BEFORE the query did.
       *
       * Typing a query is asking to be shown something. Hiding a match
       * because of when it is dated answers a question nobody asked, and the
       * day heading above the row says plainly that it is ahead. */
      if (!q && (tx.date ?? '') > cutoff) return false
      /* Was description-and-category only. An account name and the amount
         are both things people search by, and neither used to work - see
         features/transactions/lib/search.ts. */
      if (q && !txMatches(tx, q)) return false
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      // Any of the picked accounts, on any of the three sides a transaction
      // can name one.
      // Widened only for the type: a side with no account is looked for, and not found.
      const picked: ReadonlyArray<string | null | undefined> = accountFilters
      if (
        accountFilters.length &&
        !picked.includes(tx.account) &&
        !picked.includes(tx.fromAccount) &&
        !picked.includes(tx.toAccount)
      )
        return false
      if (categoryFilter && tx.category !== categoryFilter) return false
      if (tagFilter && !tx.tags?.includes(tagFilter)) return false
      if (!inDateRange(tx, dateRange, customFrom, customTo)) return false
      if (amountMin != null && (tx.amount ?? 0) * planFactor(tx) < amountMin) return false
      if (amountMax != null && (tx.amount ?? 0) * planFactor(tx) > amountMax) return false
      return true
    })
  }, [
    foldedTx,
    deferredSearch,
    typeFilter,
    accountFilters,
    categoryFilter,
    tagFilter,
    dateRange,
    customFrom,
    customTo,
    amountMin,
    amountMax,
  ])

  /* Each loan payment as the one row it was, not its two halves - see
     features/accounts/lib/loans.ts foldLoanPayments. Only what the list draws: the calendar,
     the filter's count and every total still read filteredTx. */
  const shownTx = useMemo(() => foldLoanPayments(filteredTx), [filteredTx])

  /* Several at once: holding a row, or the button by the title, starts it. */
  const pick = usePickRows(shownTx, txAll ?? [], showToast)
  const hold = useHold<number>(id => {
    if (!pick.picking) pick.start(id)
  })
  const [pickSheet, setPickSheet] = useState<'tag' | 'category' | null>(null)
  const pickKind = pick.rows.find(canRecategorize)?.type

  /* A page at a time, the next one added before you reach the end - no
     "Load more" to tap. See shared/ui/InfiniteList. */
  const list = useInfiniteList(shownTx, { page: PAGE_SIZE, resetKey: filterSig })
  const visibleTx = list.visible
  const groups = useMemo(() => groupByDate(visibleTx), [visibleTx])
  // Over every row the filters leave, so the day a page ends on is whole.
  const dayTotals = useMemo(() => totalsByDay(filteredTx), [filteredTx])

  /* Rows that arrive and leave - see shared/ui/Presence.tsx. The view is
     everything filteredTx is computed from, with the DEFERRED search: the
     list changes when that does, and keying on the raw input would let a
     filtering keystroke read as rows being deleted. */
  /* The whole filtered list, not the page on screen: scrolling another page
     in is not fifty rows arriving, and counted as that it redrew the list
     every time the end came near. */
  const allIds = useMemo(() => (txAll ?? []).map(t => t.id!), [txAll])
  const visibleIds = useMemo(() => filteredTx.map(t => t.id!), [filteredTx])
  const viewKey = [
    deferredSearch,
    typeFilter,
    accountFilters.join('\u001f'),
    categoryFilter,
    tagFilter,
    dateRange,
    customFrom,
    customTo,
    amountMin,
    amountMax,
  ].join('\u001e')
  const rows = useRowMotion({ scope: 'ledger', ready: !loading, allIds, visibleIds, viewKey })

  // Type is now inline — only count date/account/category as "hidden" filter state
  const activeFilterCount =
    (dateRange !== 'all' ? 1 : 0) +
    (accountFilters.length ? 1 : 0) +
    (categoryFilter ? 1 : 0) +
    (tagFilter ? 1 : 0) +
    (amountMin != null || amountMax != null ? 1 : 0)
  /* Whether anything at all is narrowing the list - the search, the type
     chips or the filter sheet - which is what an empty list means depends
     on. */
  const narrowed = activeFilterCount > 0 || typeFilter !== 'all' || deferredSearch.trim() !== ''

  /* A row swiped away: into Recently deleted, with Undo on the toast. A
     plan's payment goes to the plan's own confirmation instead - one gesture
     should not take every month of it without saying so - and the row
     slides back. */
  async function swipeDelete(tx: Transaction) {
    if (isInstallmentRow(tx)) {
      setDetailIntent('delete')
      setSelectedTx(tx)
      return false
    }
    try {
      const moved = await moveToTrash([tx])
      if (!moved) return false
      showToast(moved.count > 1 ? `Deleted with ${moved.count - 1} linked` : 'Moved to Recently deleted', 'success', {
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            const n = await restoreFromTrash(moved.id)
            showToast(n ? 'Transaction put back' : 'Already put back', n ? 'success' : 'warning')
          } catch (e) {
            console.error('[Transactions] undo failed:', e)
            showToast('Could not undo that. It is in Recently deleted.', 'error')
          }
        },
      })
      return true
    } catch (e) {
      console.error('[Transactions] delete failed:', e)
      showToast('Could not delete that. Try again.', 'error')
      return false
    }
  }

  /* The tile, tapped: file the row under another category. A plan's months
     move together, so the plan is not left half in one category. Rows like
     it still under the old one are offered too (transactions/othersLike.ts). */
  async function refileTx(tx: Transaction, cat: Category) {
    if (!cat || cat.name === tx.category) return
    const rows = isInstallmentRow(tx) ? findInstallmentGroup(tx, txAll ?? []) : [tx]
    const others = othersLike(
      tx,
      txAll ?? [],
      rows.map(r => r.id),
    )
    try {
      const before = await recategorize(rows, cat.name)
      announceRefile(showToast, {
        message: rows.length > 1 ? `${rows.length} payments filed under ${cat.name}` : `Filed under ${cat.name}`,
        before,
        category: cat.name,
        from: tx.category,
        others,
        tag: 'Transactions',
      })
    } catch (e) {
      console.error('[Transactions] recategorize failed:', e)
      showToast('Could not change the category. Try again.', 'error')
    }
  }

  function clearFilters() {
    setTypeFilter('all')
    setDateRange('all')
    setCustomFrom('')
    setCustomTo('')
    setAccountFilters([])
    setCategoryFilter(null)
    setTagFilter(null)
    setAmountMin(null)
    setAmountMax(null)
  }

  return (
    <div className="pb-4">
      {/* ── Header ── */}
      {/* While rows are being picked it says how many, and stays in sight:
          the way out has to be there however far down the list you are. */}
      <div
        className={cx(
          'flex items-center justify-between px-5 pt-safe-header pb-4',
          pick.picking && 'sticky top-0 z-30 bg-page',
        )}
      >
        <h1
          aria-live="polite"
          className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums"
        >
          {pick.picking ? (pick.rows.length ? `${pick.rows.length} selected` : 'Select transactions') : 'Transactions'}
        </h1>
        <div className={cx('flex items-center gap-2', pick.picking && 'h-9')}>
          {pick.picking && <TextButton onClick={pick.end}>Cancel</TextButton>}
          {!pick.picking && viewMode === 'list' && shownTx.length > 0 && (
            <IconButton label="Select transactions" variant="surface" onClick={() => pick.start()}>
              <IconCheckCircle size={16} />
            </IconButton>
          )}
          {/* Single view mode toggle — icon swaps between list and calendar.

              The accent fill is the one header accent left in the app, and it
              is not chrome: it means calendar mode is ON. Same for the filter
              button beside it. */}
          {!pick.picking && (
            <IconButton
              label={viewMode === 'list' ? 'Switch to calendar view' : 'Switch to list view'}
              variant={viewMode === 'calendar' ? 'primary' : 'surface'}
              onClick={() => setViewMode(viewMode === 'list' ? 'calendar' : 'list')}
            >
              {viewMode === 'list' ? (
                /* Calendar icon — shown in list mode to indicate "switch to calendar" */
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              ) : (
                /* List icon — shown in calendar mode to indicate "switch to list" */
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
              )}
            </IconButton>
          )}
        </div>
      </div>

      {/* ── Search bar (always visible) ── */}
      <div className="px-5 mb-3">
        {/* Fully round, like every other field and button in the app - it
            was the last rounded-xl control on the page. The markup that used
            to be spelled out here is shared/ui/SearchField.tsx now; the
            account creation flow needed the same bar and had grown a
            different one. */}
        <SearchField
          value={search}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
          onClear={() => setSearch('')}
        />
      </div>

      <SearchResults groups={wideHits} />

      {/* ── Type filter (always visible) ── */}
      <QuickTypeFilter
        typeFilter={typeFilter}
        setTypeFilter={setTypeFilter}
        onOpenFilters={() => setFilterOpen(true)}
        activeFilterCount={activeFilterCount}
      />

      {/* ── Active filter tags (date / account / category only) ── */}
      {activeFilterCount > 0 && (
        <Rail className="items-center gap-2 px-5 pb-3">
          {dateRange !== 'all' && (
            <FilterTag
              onRemove={() => {
                setDateRange('all')
                setCustomFrom('')
                setCustomTo('')
              }}
            >
              {dateRange === 'custom'
                ? (rangeWords({ from: customFrom, to: customTo }, toDateInput()) ?? 'Custom')
                : (DATE_OPTS.find(o => o.value === dateRange)?.label ?? '')}
            </FilterTag>
          )}
          {accountFilters.map(name => (
            <FilterTag key={name} onRemove={() => setAccountFilters(prev => prev.filter(n => n !== name))}>
              {name}
            </FilterTag>
          ))}
          {categoryFilter && <FilterTag onRemove={() => setCategoryFilter(null)}>{categoryFilter}</FilterTag>}
          {tagFilter && <FilterTag onRemove={() => setTagFilter(null)}>{`#${tagFilter}`}</FilterTag>}
          {(amountMin != null || amountMax != null) && (
            <FilterTag
              onRemove={() => {
                setAmountMin(null)
                setAmountMax(null)
              }}
            >
              {amountMax == null
                ? `${baseSymbol()}${(amountMin ?? 0).toLocaleString('en-PH')} and up`
                : `${baseSymbol()}${(amountMin ?? 0).toLocaleString('en-PH')} to ${baseSymbol()}${amountMax.toLocaleString('en-PH')}`}
            </FilterTag>
          )}
        </Rail>
      )}

      {/* ── Transaction list / Calendar view ── */}
      {viewMode === 'calendar' ? (
        <CalendarView
          transactions={filteredTx}
          month={calMonth}
          onMonth={ym => {
            setCalMonth(ym)
            setCalSelected(null)
          }}
          selectedDate={calSelected}
          onSelectDate={setCalSelected}
          catMap={catMap}
          onTxClick={setSelectedTx}
        />
      ) : loading ? (
        <LedgerSkeleton />
      ) : filteredTx.length === 0 ? (
        /* Two different moments. Narrowed, there are rows and none of them
           match. Not narrowed, there are simply none yet - and "adjust your
           filters" sent someone new looking for filters they never set. */
        narrowed ? (
          <EmptyState art="notFound" title="Nothing matches" body="Try another search, or clear the filters." />
        ) : (
          <EmptyState art="ledger" title="No transactions yet" />
        )
      ) : (
        <>
          {/* Keyed by the epoch, so a change of view redraws the list rather
              than animating every row in and out of it. */}
          <AnimatePresence key={rows.epoch} initial={false}>
            {groups.map(({ date, txs }) => {
              /* A day that is new as a whole arrives as a whole - its heading
                 and card together - rather than as an empty card whose row
                 then opens inside it. */
              const dayArrival = txs.every(t => rows.arrival(t.id!) !== 'none') ? rows.arrival(txs[0].id!) : 'none'
              return (
                // pb-1, not mb-1: padding closes with the day when it leaves.
                <PresenceItem key={date} appear={dayArrival} className="pb-1">
                  <DayHeading date={date} totals={dayTotals.get(date)} />

                  <Card clip className="mx-5">
                    <AnimatePresence initial={false}>
                      {txs.map((tx, i) => (
                        <PresenceItem key={tx.id} appear={dayArrival === 'none' ? rows.arrival(tx.id!) : 'none'}>
                          <SwipeRow
                            label={`Delete ${tx.description || tx.category || 'transaction'}`}
                            onDelete={() => swipeDelete(unfoldLoanPayment(tx))}
                            disabled={pick.picking}
                          >
                            <div {...hold.bind(tx.id!)}>
                              <TxRow
                                tx={tx}
                                catMap={catMap}
                                picked={pick.picking ? pick.has(tx.id!) : undefined}
                                onClick={t => {
                                  if (pick.picking) {
                                    pick.toggle(t.id!)
                                    return
                                  }
                                  setDetailIntent('detail')
                                  setSelectedTx(t)
                                }}
                                onCategory={pick.picking ? undefined : setQuickCatTx}
                              />
                            </div>
                          </SwipeRow>
                          {/* Under the text, not under the tile: the row is led
                              by a 40px glyph, so the line starts where the row's
                              content does rather than cutting the card in half. */}
                          <RowDivider hidden={i === txs.length - 1} between={pick.between(tx.id!, txs[i + 1]?.id)} />
                        </PresenceItem>
                      ))}
                    </AnimatePresence>
                  </Card>
                </PresenceItem>
              )
            })}
          </AnimatePresence>

          <ListEnd list={list} done={`All ${shownTx.length} transactions`} />
        </>
      )}

      {/* The way back to what was deleted, at the foot of where it was
          deleted from - only while there is something there. */}
      {viewMode === 'list' && !loading && trashCount! > 0 && (
        <div className="flex justify-center mt-6 px-5">
          <Link
            to="/transactions/deleted"
            className="press press-fade active:opacity-60 text-13 font-semibold text-slate-500 dark:text-slate-400 px-3 py-2"
          >
            Recently deleted · {trashCount}
          </Link>
        </div>
      )}

      {/* The tile's own sheet: this row, filed somewhere else. */}
      <CategoryPickerSheet
        open={!!quickCatTx}
        onClose={() => setQuickCatTx(null)}
        title="Change category"
        categories={(categories ?? []).filter(c => c.type === quickCatTx?.type)}
        selected={quickCatTx ? catMap[String(quickCatTx.category)] : null}
        onSelect={cat => {
          if (quickCatTx) refileTx(quickCatTx, cat)
        }}
        intro={
          quickCatTx && (
            <p className="mb-4 text-13 text-slate-500 dark:text-slate-400 truncate">
              <span className="font-semibold text-slate-800 dark:text-white">
                {quickCatTx.description || quickCatTx.category}
              </span>
              {' · '}
              {fmt(Math.abs(quickCatTx.amount ?? 0), currencyOfTx(quickCatTx))}
              {isInstallmentRow(quickCatTx) ? ' · every payment in the plan' : ''}
            </p>
          )
        }
      />

      {pick.picking && (
        <PickBar
          rows={pick.rows}
          onTag={() => setPickSheet('tag')}
          onCategory={() => setPickSheet('category')}
          onDelete={pick.remove}
        />
      )}
      <TagRowsSheet open={pickSheet === 'tag'} onClose={() => setPickSheet(null)} rows={pick.rows} onDone={pick.end} />
      <CategoryPickerSheet
        open={pickSheet === 'category'}
        onClose={() => setPickSheet(null)}
        title="Change category"
        categories={(categories ?? []).filter(c => c.type === pickKind)}
        selected={null}
        onSelect={cat => {
          setPickSheet(null)
          pick.refile(cat)
        }}
      />

      {/* ── Filter sheet ── */}
      <FilterModal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        typeFilter={typeFilter}
        dateRange={dateRange}
        setDateRange={setDateRange}
        customFrom={customFrom}
        setCustomFrom={setCustomFrom}
        customTo={customTo}
        setCustomTo={setCustomTo}
        accountFilters={accountFilters}
        setAccountFilters={setAccountFilters}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        tags={tags}
        tagFilter={tagFilter}
        setTagFilter={setTagFilter}
        amountMin={amountMin}
        setAmountMin={setAmountMin}
        amountMax={amountMax}
        setAmountMax={setAmountMax}
        accounts={accounts ?? []}
        categories={categories ?? []}
        allTxs={txAll ?? []}
        activeCount={activeFilterCount}
        onClear={clearFilters}
        filteredCount={filteredTx.length}
      />

      {/* ── Detail / edit sheet ── */}
      <TxDetailSheet
        /* Editing opens the form that created it, not five rows in a
           panel. See features/transactions/components/TxDetailSheet.tsx onEdit. */
        onEdit={(t: Transaction) => editTransaction(navigate, t, () => setSelectedTx(null))}
        open={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        transaction={selectedTx}
        accounts={accounts ?? []}
        categories={categories ?? []}
        startWith={detailIntent}
      />
    </div>
  )
}
