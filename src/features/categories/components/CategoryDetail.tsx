import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

import { DetailTxRow } from '@/features/accounts/components/DetailParts'
import {
  RANGE_TITLE,
  SPEND_TREND_RANGES,
  DAY_MS,
  buildSpendTrend,
  spendSpan,
  spendBaseline,
  BalanceTrend,
} from '@/features/accounts/components/Trend'
import { budgetTone } from '@/features/budget/components/BudgetMeter'
import { billCategories } from '@/features/budget/lib/billLimits'
import { budgetLevel } from '@/features/budget/lib/budgetLevels'
import { effectiveLimit } from '@/features/budget/lib/rollover'
import TxDetailSheet from '@/features/transactions/components/TxDetailSheet'
import { editTransaction } from '@/features/transactions/lib/editTransaction'
import { isAdjustment, isIncome, isSpend } from '@/features/transactions/lib/flows'
import { foldPlans, spendingRows } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import SubPage from '@/shared/components/SubPage'
import { useBack } from '@/shared/hooks/useBack'
import { useRollover, useTable } from '@/shared/hooks/useTable'
import { txBase } from '@/shared/lib/money/fxContext'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import { CATEGORY_FALLBACK } from '@/shared/lib/tones'
import { txMonthKey } from '@/shared/lib/txDate'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import { useFitText } from '@/shared/ui/fitText'
import { ListEnd, useInfiniteList } from '@/shared/ui/InfiniteList'
import ProgressBar from '@/shared/ui/ProgressBar'
import RangePills from '@/shared/ui/RangePills'
import SectionLabel from '@/shared/ui/SectionLabel'
import { SkeletonHero, SkeletonList } from '@/shared/ui/Skeleton'

import CategoryTile from './CategoryTile'

import type { Transaction } from '@/types'

const NO_ROWS: Transaction[] = []

/**
 * One category.
 *
 * ── What it is for ──
 *
 * The budget page can tell you Food is at 108%. It cannot tell you WHY, and
 * "why" is always the next question - which is a list of the things you
 * actually bought, and a line showing whether the overspend was one bad
 * Saturday or a steady drift all month. Both of those need a screen.
 *
 * It is deliberately the account page's shape: the same chart, the same range
 * chips, the same transaction rows. A category and an account are two ways of
 * slicing one ledger, and a reader who has learned one screen should not have
 * to learn the other.
 *
 * ── The chart is not a balance ──
 *
 * An account's line ends at the balance the page shows. A category has no
 * balance - only a total over a window - so its line starts at zero on the
 * left and climbs to what the window cost. See features/insights/lib/trend.ts. The figure
 * beside the range title is that line's right-hand end, which is the same
 * promise the account page makes about its own.
 *
 * ── Which rows ──
 *
 * Everything filed under this category, minus anything dated ahead. Same
 * cutoff as the Budget page, the Transactions list and Insights: an
 * installment plan books every month's charge the day you buy, and those rows
 * are real for available credit but are not money spent. The account page is
 * where they stay visible, because that is where what-is-owed lives.
 */
export default function CategoryDetail() {
  const navigate = useNavigate()
  /* Not decoded here, however much it looks like it should be. React Router
     has already run the segment through decodeURIComponent, so a second pass
     is not a no-op - it is a crash. A category called "50% off" arrives as
     "50%25%20off" in the URL, comes back as "50% off" from useParams, and
     decoding THAT throws URIError on the stray percent. Found by opening the
     route, not by reading the docs. */
  const { name = '' } = useParams()
  const back = useBack('/budget')

  const [trendRange, setTrendRange] = useState('1m')
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)

  const categories = useTable('categories')
  const accounts = useTable('accounts', [])
  const transactions = useTable('transactions')
  const recurring = useTable('recurring', [])
  const globalRollover = useRollover() ?? false

  /* One clock reading for the whole render, like the Budget page - otherwise
     the month total and the cutoff can straddle midnight, and every memo
     below has to leave the date out of its deps to stay stable. */
  const now = useMemo(() => new Date(), [])

  const cat = useMemo(() => (categories ?? []).find(c => c.name === name) ?? null, [categories, name])

  /* Matched on the NAME, not the id. A transaction stores its category as a
     string and renaming one rewrites every row, so the name is the join key
     the rest of the app already uses - and a category that has since been
     deleted still has a page with its history on it. */
  const catTxs = useMemo(() => {
    if (!transactions) return null
    const cutoff = scheduledCutoff()
    // An installment plan as its purchase, once (features/transactions/lib/installments).
    return foldPlans(
      transactions
        .filter(t => t.category === name && (t.date ?? '') <= cutoff)
        .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? ''))),
      transactions,
    )
  }, [transactions, name])
  /* The figures read the same rows as spending: a plan's whole price the
     month it was bought, the later months nothing. */
  const spendTxs = useMemo(() => {
    if (!transactions) return null
    const cutoff = scheduledCutoff()
    return spendingRows(transactions).filter(t => t.category === name && (t.date ?? '') <= cutoff)
  }, [transactions, name])

  // An inflow category counts money arriving. Same arithmetic, different word
  // on it - calling a salary "spent" would be nonsense.
  const isInflow = cat?.type === 'inflow'
  const verb = isInflow ? 'Received' : 'Spent'
  const spentRef = useFitText<HTMLParagraphElement>(15)

  /* This month's figure is the Budget row's figure: only the rows that are
     this category's kind of money. A debt repaid into Food is an inflow filed
     under Food - it belongs in the list below, and it is not spending. */
  const counts = isInflow ? isIncome : isSpend
  const monthKeyNow = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const monthAll = useMemo(() => {
    if (!spendTxs) return 0
    return spendTxs.filter(t => counts(t) && txMonthKey(t.date) === monthKeyNow).reduce((sum, t) => sum + txBase(t), 0)
  }, [spendTxs, counts, monthKeyNow])
  // What of it was on a trip kept out of the limits: said on its own, so the figure is still the Budget row's.
  const onTrips = useMemo(
    () =>
      !isInflow && (cat?.budget ?? 0) > 0
        ? (spendTxs ?? [])
            .filter(t => isSpend(t) && t.outsideLimits && txMonthKey(t.date) === monthKeyNow)
            .reduce((sum, t) => sum + txBase(t), 0)
        : 0,
    [spendTxs, isInflow, cat, monthKeyNow],
  )
  const monthTotal = monthAll - onTrips

  /* What the chart and its "usual" line are drawn from: the same rows less
     balance corrections and investment value updates, which are filed under a
     category but are neither income nor spending (features/transactions/lib/flows.ts). They stay in
     the list below, where they explain a balance. */
  const flowTxs = useMemo(() => (spendTxs ?? []).filter(t => !isAdjustment(t)), [spendTxs])
  // The list below, a page at a time as you scroll (ui/InfiniteList).
  const pagedTxs = useInfiniteList(catTxs ?? NO_ROWS, { resetKey: name })

  const range = useMemo(() => SPEND_TREND_RANGES.find(r => r.key === trendRange) ?? SPEND_TREND_RANGES[1], [trendRange])

  /* The dashed reference: what a window this long usually costs you, taken
     from the history BEFORE this one. Null when there is not enough of it -
     and null on ALL always, because a window that is your whole history has
     nothing left over to be compared against. See features/insights/lib/trend.ts. */
  const span = useMemo(() => spendSpan({ txs: flowTxs, range, now: now.getTime() }), [flowTxs, range, now])
  const baseline = useMemo(() => spendBaseline({ txs: flowTxs, span, now: now.getTime() }), [flowTxs, span, now])
  const usualTotal = baseline ? baseline.dailyRate * (span / DAY_MS) : null

  const trend = useMemo(
    () =>
      buildSpendTrend({
        txs: flowTxs,
        range,
        now: now.getTime(),
        usualPerDay: baseline?.dailyRate ?? null,
      }),
    [flowTxs, range, now, baseline],
  )
  const rangeTotal = trend.length ? trend[trend.length - 1].value : 0

  /* The EFFECTIVE limit, rollover included - the one the Budget row that
     opened this page was measured against, so the two never disagree. */
  const budget = useMemo(() => {
    if (!cat || isInflow || !((cat.budget ?? 0) > 0)) return cat?.budget ?? 0
    return effectiveLimit({ cat, txs: transactions ?? [], month: monthKeyNow, globalDefault: globalRollover }).effective
  }, [cat, isInflow, transactions, monthKeyNow, globalRollover])
  const hasLimit = (cat?.budget ?? 0) > 0
  const pct = budget > 0 ? (monthTotal / budget) * 100 : monthTotal > 0 && hasLimit ? 100 : 0
  // Only an over is news on a limit that is there for a bill (budget/lib/billLimits.ts).
  const forBill = useMemo(() => billCategories(categories, recurring).has(name), [categories, recurring, name])
  const tone = budgetTone(pct, null, hasLimit ? budgetLevel(monthTotal, budget, forBill) : 'ok')
  const left = budget - monthTotal

  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])

  const loading = !categories || !transactions

  return (
    <SubPage title={name || 'Category'} onBack={back}>
      {loading ? (
        <div className="px-5">
          <SkeletonHero />
          <SkeletonList rows={5} />
        </div>
      ) : (
        <>
          {/* ── What it has cost this month ──────────────────────────────

              This month rather than the chart's range, on purpose: it is the
              figure the Budget row you tapped was showing, and a detail
              screen whose headline disagrees with the row that opened it is
              a detail screen you stop trusting. The range total lives beside
              the chart, where the range is. ── */}
          <section className="px-5 mt-2">
            <Card padding="md">
              <div className="flex items-center gap-3.5">
                <CategoryTile cat={cat} size={48} glyph={24} />
                <div className="min-w-0 flex-1">
                  <p className="text-11 font-semibold text-slate-400 dark:text-slate-500">{verb} this month</p>
                  <p
                    ref={spentRef}
                    className="text-28 font-bold tabular-nums text-slate-900 dark:text-white leading-tight truncate"
                  >
                    {fmt(monthTotal)}
                  </p>
                </div>
              </div>

              {hasLimit ? (
                <>
                  <ProgressBar className="mt-3.5" value={pct} color={tone.color} />
                  <p className="mt-2 text-11 tabular-nums text-slate-500 dark:text-slate-400">
                    <span className={`font-semibold ${tone.textClass}`}>{Math.round(pct)}%</span>
                    {' of '}
                    {fmt(budget)}
                    {' · '}
                    {left >= 0 ? `${fmtCompact(left)} left` : `${fmtCompact(-left)} over`}
                  </p>
                  {onTrips > 0 && (
                    <p className="mt-1 text-11 tabular-nums text-slate-500 dark:text-slate-400">
                      {fmt(onTrips)} more on trips, outside this limit
                    </p>
                  )}
                </>
              ) : (
                /* Not an error, and not a nudge either. A category with no
                   limit is an ordinary thing - most have none - so this says
                   what is true and stops. */
                <p className="mt-3 text-11 text-slate-400 dark:text-slate-500">No monthly limit set</p>
              )}
            </Card>
          </section>

          {/* ── Over time ─────────────────────────────────────────────────

              The account page's chart, chips below it for the same reason:
              the reading order is "here is the shape, and here is the span
              it covers". ── */}
          <section className="px-5 mt-7">
            {/* In a card, where the account page leaves its chart on the
                page. Both readings are defensible there and only one is here:
                that page opens on a card face, so the chart below it is
                clearly part of the same object, while this one opens on a
                card of its own - and a chart floating under a card reads as
                having come loose from it.

                The card owns the side padding, so the chart is told not to
                add the page gutter it would otherwise assume. */}
            <Card padding="md">
              <div className="flex items-start justify-between">
                <SectionLabel inset="none" gap="none">
                  {RANGE_TITLE[range.key]}
                </SectionLabel>
                <div className="text-right shrink-0">
                  <p className="text-11 font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                    {fmtCompact(rangeTotal)}
                  </p>
                  {/* The dashed line, named. An unexplained reference on a
                      chart is a mystery the reader has to solve before they
                      can use it, and the same slate this line is drawn in is
                      what ties the two together. */}
                  {usualTotal != null && (
                    <p className="text-10 tabular-nums text-slate-400 dark:text-slate-500 mt-0.5">
                      usually {fmtCompact(usualTotal)}
                    </p>
                  )}
                </div>
              </div>
              <BalanceTrend
                data={trend}
                color={cat?.color ?? CATEGORY_FALLBACK}
                rangeKey={range.key}
                rangeTitle={RANGE_TITLE[range.key]}
                valueLabel={verb}
                emptyTitle={`Nothing · ${RANGE_TITLE[range.key].toLowerCase()}`}
                emptyBody={isInflow ? 'No income in this category' : 'No spending in this category'}
                baselineKey={usualTotal != null ? 'usual' : null}
                baselineLabel="Usually"
                padClass=""
              />
              <div className="mt-2.5">
                <RangePills options={SPEND_TREND_RANGES} value={range.key} onChange={setTrendRange} />
              </div>
            </Card>
          </section>

          {/* ── The rows themselves ─────────────────────────────────────── */}
          <section className="px-5 mt-7">
            <SectionLabel gap="loose">Transactions · {catTxs?.length ?? 0}</SectionLabel>
            {!catTxs?.length ? (
              <EmptyState art="ledger" title="Nothing here yet" body={`Anything you file under ${name} will show up`} />
            ) : (
              <div>
                <Card clip>
                  {pagedTxs.visible.map((tx, i) => (
                    <div key={tx.id ?? i}>
                      {/* The account, where an account page prints the category.
                        Both rows answer "and the other axis?" - naming the
                        category here would only repeat the title. accountName
                        is the row's own account, which is what makes an
                        expense read as money leaving rather than arriving. */}
                      <DetailTxRow
                        tx={tx}
                        accountName={tx.account}
                        onSelect={setSelectedTx}
                        catMap={catMap}
                        label={tx.description || tx.account || name}
                        meta={tx.description ? tx.account : ''}
                      />
                      {i < pagedTxs.visible.length - 1 && <Divider inset="row" />}
                    </div>
                  ))}
                </Card>
                <ListEnd list={pagedTxs} done={`All ${catTxs.length} transactions`} />
              </div>
            )}
          </section>
        </>
      )}

      <TxDetailSheet
        /* Editing opens the form that created it, not five rows in a
           panel. See features/transactions/components/TxDetailSheet.tsx onEdit. */
        onEdit={(t: Transaction) => editTransaction(navigate, t, () => setSelectedTx(null))}
        open={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        transaction={selectedTx}
        accounts={accounts ?? []}
        categories={categories ?? []}
      />
    </SubPage>
  )
}
