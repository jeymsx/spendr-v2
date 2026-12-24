import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import db from '@/db/db'
import { useAccountsView } from '@/features/accounts/lib/accounts'
import { foldLoanPayments } from '@/features/accounts/lib/loans'
import BudgetGauge from '@/features/budget/components/BudgetGauge'
import { isBudgeted } from '@/features/budget/lib/budgetLevels'
import { effectiveLimit, monthKey } from '@/features/budget/lib/rollover'
import { getGreeting } from '@/features/home/components/Shared'
import { AccountCard, IconFlipSides } from '@/features/home/components/Tiles'
import { useWalletClip, TAB_H } from '@/features/home/components/Wallet'
import useForecast from '@/features/insights/hooks/useForecast'
import { useInsightsData } from '@/features/insights/hooks/useInsightsData'
import useToSpend from '@/features/insights/hooks/useToSpend'
import { useNetWorthSeries, monthEnds, NET_RANGES, NET_RANGE_WORDS } from '@/features/insights/lib/netWorthOverTime'
import { changeOf } from '@/features/insights/lib/period'
import { shortDate, TxDescription, TxAmount, TxCategoryText } from '@/features/transactions/components/desktop/TxParts'
import { isSpend } from '@/features/transactions/lib/flows'
import { foldPlans, spendingRows } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { cardGradient } from '@/shared/lib/accentTheme'
import { inSentence } from '@/shared/lib/dayWords'
import { txBase } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { QUIET } from '@/shared/lib/tones'
import { txMonthKey } from '@/shared/lib/txDate'
import { useTheme } from '@/shared/providers/ThemeContext'
import { cx } from '@/shared/ui/cx'
import Btn from '@/shared/ui/desktop/Button'
import { AreaTrend } from '@/shared/ui/desktop/Charts'
import { Segmented } from '@/shared/ui/desktop/Controls'
import DataTable from '@/shared/ui/desktop/DataTable'
import { Stat, Money, AccountTile, CategoryTile, Progress, Empty, Skeleton, Roll } from '@/shared/ui/desktop/Display'
import { useFitText } from '@/shared/ui/desktop/fitText'
import { IChevronRight } from '@/shared/ui/desktop/Icons'
import Page from '@/shared/ui/desktop/Page'
import Panel from '@/shared/ui/desktop/Panel'
import { CardSkeleton, RowsSkeleton, StatCardSkeleton } from '@/shared/ui/desktop/Skeletons'
import Tag from '@/shared/ui/Tag'
import { useSwap } from '@/shared/ui/useSwap'

import type { Account, MetaRow } from '@/types'

/**
 * Home on a computer: where the money stands, at a glance.
 *
 * Four figures across the top - net worth and how it has moved this month,
 * what this month has spent and brought in, what is safe to spend before
 * payday. Under them the net worth over time beside the accounts, and what
 * just happened beside what is coming and the budget.
 *
 * Every figure is the phone's own reading: the wallet's net worth
 * (features/insights/lib/netWorth via data/accounts), Insights' month (useInsightsData),
 * the forecast's safe to spend and next 30 days (useForecast), Home's
 * budget and Recent rules.
 */
const WALLET_CORNERS = { top: 24, bottom: 24 }

/** How much of its limit a budget row has used. A limit carried down to nothing with money spent is all of it. */
const usedPct = (c: { spent: number; budget: number }) =>
  c.budget > 0 ? (c.spent / c.budget) * 100 : c.spent > 0 ? 100 : 0

const StandingNote = lazy(() => import('@/features/home/components/standing/StandingNote'))

export default function WebHome() {
  const navigate = useNavigate()
  // Where you stand, in a few sentences: found by clicking the greeting (components/standing).
  const [noteOpen, setNoteOpen] = useState(false)
  const nameMeta = useLiveQuery<MetaRow<string> | undefined | null>(
    () => db.meta.get('displayName') as Promise<MetaRow<string> | undefined>,
    [],
    null,
  )
  const name = nameMeta?.value?.trim() || ''
  const { loading, breakdown, groups, txAll, base, credit } = useAccountsView()
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  // The default a category with no opinion of its own carries by (features/budget/lib/rollover.ts).
  const rolloverDefault = useLiveQuery(async () => !!(await db.meta.get('budgetRollover'))?.value, [], false)
  const period = useMemo(() => ({ range: '1m', month: null }), [])
  const month = useInsightsData(period)
  const { forecast } = useForecast(30)
  const safe = useToSpend(forecast)
  const [range, setRange] = useState('6m')
  const { accentColor, theme } = useTheme()
  // The phone's silhouette with the desktop cards' 24px corners.
  const [walletRef, walletClip] = useWalletClip(WALLET_CORNERS)
  const [pilesOpen, setPilesOpen] = useState(() => {
    try {
      return localStorage.getItem('netWorthBreakdown') !== 'closed'
    } catch {
      return true
    }
  })
  /* In a window too narrow for all four, which two show: remembered, like the fold. */
  const [pair, setPair] = useState(() => {
    try {
      return localStorage.getItem('netWorthPair') === 'second' ? 'second' : 'first'
    } catch {
      return 'first'
    }
  })
  const pairSwap = useSwap(pair)
  const flipPair = () => {
    const next = pair === 'first' ? 'second' : 'first'
    setPair(next)
    try {
      localStorage.setItem('netWorthPair', next)
    } catch {
      /* private mode */
    }
  }
  const series = useNetWorthSeries(range)
  // The wallet's figure is the page's biggest type; a seven-figure fortune steps down to fit (ui/fitText).
  const netWorthRef = useFitText<HTMLDivElement>(30)

  const { current: nwNow, txs: nwTxs, debts: nwDebts, includeDebts: nwInclude } = series
  const ends = useMemo(
    () =>
      nwNow == null || !nwTxs.length
        ? []
        : monthEnds({
            txs: nwTxs,
            current: nwNow,
            months: 2,
            debts: nwDebts,
            includeDebts: nwInclude,
          }),
    [nwNow, nwTxs, nwDebts, nwInclude],
  )
  const thisMonthChange = ends[0]?.change ?? null

  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])
  const acctMap = useMemo(
    () => Object.fromEntries(groups.flatMap(g => g.rows).map(r => [r.acct.name, r.acct])),
    [groups],
  )

  const recent = useMemo(() => {
    const cutoff = scheduledCutoff()
    // An installment plan as its purchase, once (features/transactions/lib/installments).
    return foldLoanPayments(
      foldPlans(
        txAll.filter(t => (t.date ?? '') <= cutoff).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
        txAll,
      ),
    ).slice(0, 8)
  }, [txAll])

  const budget = useMemo(() => {
    const pfx = txMonthKey(new Date().toISOString())
    const cutoff = scheduledCutoff()
    const spentBy: Record<string, number> = {}
    for (const t of spendingRows(txAll)) {
      if (isSpend(t) && txMonthKey(t.date) === pfx && (t.date ?? '') <= cutoff)
        spentBy[t.category as string] = (spentBy[t.category as string] ?? 0) + txBase(t)
    }
    /* The limit IN FORCE this month, carry included, as the Budget page shows
       it; and spending categories only, so an inflow category's stray budget
       is not counted as a limit. */
    const thisMonth = monthKey(new Date())
    const rows = (categories ?? [])
      .filter(isBudgeted)
      .map(c => ({
        ...c,
        budget: effectiveLimit({ cat: c, txs: txAll, month: thisMonth, globalDefault: rolloverDefault }).effective,
        spent: spentBy[c.name] ?? 0,
      }))
      .sort((a, b) => usedPct(b) - usedPct(a))
    const total = rows.reduce((s, c) => s + c.budget, 0)
    const spent = rows.reduce((s, c) => s + c.spent, 0)
    return { rows, total, spent, pct: total ? (spent / total) * 100 : 0 }
  }, [txAll, categories, rolloverDefault])

  const spentChange = month.previous ? changeOf(month.totalSpent, month.previous.spent) : null
  const net = month.totalEarned - month.totalSpent
  const payday = forecast?.safeUntil
    ? new Date(forecast.safeUntil).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
    : null
  const today = new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })
  const monthName = new Date().toLocaleDateString('en-PH', { month: 'long' })

  const chart = series.data.map(d => ({ label: d.day, value: d.value }))
  const rangeChange =
    chart.length > 1 && chart.some(d => d.value) ? chart[chart.length - 1].value - chart[0].value : null

  const cards = groups.flatMap(g => g.rows.filter(r => r.depth === 0).map(r => r.acct))
  // One row of cards: as many as fit, the last place given to the way to the rest.
  const [gridRef, cols] = useColumns(184, 16)
  const shownCards = cards.length <= cols ? cards : cards.slice(0, Math.max(1, cols - 1))
  const budgetLeft = budget.total - budget.spent
  // The figures wait for every read they are made of, so none shows a zero first.
  const waiting = loading || month.loading || !safe

  return (
    <Page
      eyebrow={today}
      title={
        /* Nothing says it is a button, on purpose: it is a thing to find. */
        <button
          type="button"
          onClick={() => setNoteOpen(true)}
          className="text-left cursor-default select-none"
          style={{ cursor: 'default' }}
        >
          <span className="d-light">
            {getGreeting()}
            {name ? ',' : ''}
          </span>
          {name ? ` ${name}!` : ''}
        </button>
      }
    >
      <div className="grid grid-cols-12 gap-5 mb-8">
        {/* The phone's wallet: its silhouette (the tab hanging off the foot,
            features/home/components/Wallet.tsx), its stitching and its pocket, in the
            accent - the one card on the page that is a thing rather than a
            figure. The tab folds the piles away, as on the phone. */}
        {/* The body ends level with the cards beside it; the tab hangs below,
            into the gap before Accounts. */}
        <div className="wallet d-home-wallet col-span-5 flex min-w-0" style={{ marginBottom: -TAB_H }}>
          <section
            ref={walletRef}
            className="wallet-card w-full px-7 pt-6 flex flex-col text-white"
            style={{ background: cardGradient(accentColor, theme), clipPath: walletClip }}
            aria-label="Net worth"
          >
            <span className="wallet-stitch" aria-hidden="true" />
            <div className="flex items-center justify-between gap-3">
              <span className="text-13 font-semibold text-white/70">Net worth</span>
              {/* The phone's switch, in the phone's place, turning over with what it shows. */}
              {pilesOpen && (
                <button
                  type="button"
                  onClick={flipPair}
                  className="min-[1360px]:hidden relative hit-slop [--hit-x:-7px] rounded text-white/60 hover:text-white/90 press press-chip"
                  aria-label={
                    pair === 'first'
                      ? 'Showing spending and savings. Show investments and what you owe.'
                      : 'Showing investments and what you owe. Show spending and savings.'
                  }
                >
                  <span
                    className="block transition-transform duration-slow ease-[var(--ease-settle)] motion-reduce:transition-none"
                    style={{ transform: pair === 'second' ? 'scaleY(-1)' : 'none' }}
                  >
                    <IconFlipSides />
                  </span>
                </button>
              )}
            </div>
            <div
              ref={netWorthRef}
              className="mt-2 text-[48px] leading-[54px] font-semibold tracking-[-0.03em] whitespace-nowrap d-figure"
            >
              {loading ? '—' : <Money value={breakdown.total} roll="home:net-worth" />}
            </div>
            {thisMonthChange != null && (
              <div className="mt-3">
                <Tag tone="onColour" size="lg" className="d-num">
                  {thisMonthChange >= 0 ? '+' : '−'}
                  {fmt(Math.abs(thisMonthChange))} this month
                </Tag>
              </div>
            )}
            <div className="flex-1" />
            <div className="wallet-fold -mx-7" data-open={pilesOpen}>
              <div className="pt-5">
                <div className="wallet-pocket px-7 pt-6 pb-5">
                  {/* Two at a time in a narrower window: four across left each 54px,
                      too few for a five-figure balance, and two rows of two made
                      the wallet taller than the cards beside it. */}
                  <div key={pair} className={cx('grid grid-cols-2 min-[1360px]:grid-cols-4 gap-x-3', pairSwap)}>
                    <Pile label="Spending" value={breakdown.spending} loading={loading} narrow={pair === 'first'} />
                    <Pile label="Savings" value={breakdown.savings} loading={loading} narrow={pair === 'first'} />
                    <Pile label="Investments" value={breakdown.invested} loading={loading} narrow={pair === 'second'} />
                    <Pile
                      label="You owe"
                      value={breakdown.credit + breakdown.loans}
                      owed
                      loading={loading}
                      narrow={pair === 'second'}
                    />
                  </div>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="wallet-tab"
              aria-expanded={pilesOpen}
              aria-label={pilesOpen ? 'Hide the breakdown' : 'Show the breakdown'}
              onClick={() =>
                setPilesOpen(v => {
                  const next = !v
                  try {
                    localStorage.setItem('netWorthBreakdown', next ? 'open' : 'closed')
                  } catch {
                    /* private mode */
                  }
                  return next
                })
              }
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </section>
        </div>

        <div className="col-span-7 grid grid-cols-2 gap-5">
          {waiting ? (
            [0, 1, 2, 3].map(i => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <Stat
                label={`Spent in ${monthName}`}
                value={<Roll id="home:spent" value={month.totalSpent} />}
                note={
                  !spentChange || !month.previous
                    ? ' '
                    : spentChange.same
                      ? `Same as ${month.previous.label}`
                      : `${spentChange.up ? '↑' : '↓'} ${spentChange.pct}% vs ${month.previous.label}`
                }
              />
              <Stat
                label={`Came in, ${monthName}`}
                value={<Roll id="home:earned" value={month.totalEarned} />}
                note={`${net >= 0 ? '+' : '−'}${fmt(Math.abs(net))} after spending`}
              />
              <Stat
                label="Safe to spend"
                value={safe == null ? '—' : <Roll id="home:safe-to-spend" value={safe.value} />}
                tone={forecast?.firstNegative ? 'neg' : null}
                note={
                  forecast?.firstNegative
                    ? 'You may run short before payday'
                    : safe?.from === 'budget'
                      ? safe.value > 0
                        ? `A day, ${inSentence(safe.line)}`
                        : safe.line
                      : safe?.unit
                        ? `A day, ${payday ? `until payday, ${payday}` : 'for the next 2 weeks'}`
                        : payday
                          ? `Until payday, ${payday}`
                          : 'For the next 2 weeks'
                }
              />
              <Stat
                label="Budget left"
                value={budget.total ? <Roll id="home:budget-left" value={Math.abs(budgetLeft)} /> : '—'}
                tone={budget.total && budgetLeft < 0 ? 'neg' : null}
                note={
                  budget.total
                    ? budgetLeft < 0
                      ? 'Over budget'
                      : `${Math.round(budget.pct)}% of ${fmt(budget.total)} used`
                    : 'No limits set'
                }
              />
            </>
          )}
        </div>
      </div>

      <section className="mb-8" aria-label="Accounts">
        <div className="d-section-head">
          <h2 className="d-section-title">Accounts</h2>
          <Link to="/accounts" className="d-link text-14">
            See all
          </Link>
        </div>
        {cards.length === 0 && !loading ? (
          <Panel>
            <Empty
              art="wallet"
              size="sm"
              title="No accounts yet"
              body="Add your cash, a bank or an e-wallet."
              action={
                <Btn variant="primary" onClick={() => navigate('/accounts/new')}>
                  Add an account
                </Btn>
              }
            />
          </Panel>
        ) : (
          <div ref={gridRef} className="d-card-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {loading && Array.from({ length: cols }, (_, i) => <CardSkeleton key={i} />)}
            {shownCards.map(a => (
              <AccountCard
                key={a.id}
                acct={a}
                hidden={false}
                stmt={credit[a.name]}
                onClick={() => navigate(`/accounts/${a.id}`)}
              />
            ))}
            {loading ? null : cards.length > shownCards.length ? (
              <MoreAccounts hidden={cards.slice(shownCards.length)} />
            ) : shownCards.length < cols ? (
              <Link to="/accounts/new" className="d-card-more" style={{ aspectRatio: '1.586' }}>
                Add an account
              </Link>
            ) : null}
          </div>
        )}
      </section>

      <div className="grid grid-cols-12 gap-5 mb-5">
        <Panel
          className="col-span-8 d-main"
          title="Net worth over time"
          meta={
            rangeChange == null
              ? null
              : `${rangeChange >= 0 ? '+' : '−'}${fmt(Math.abs(rangeChange))} ${NET_RANGE_WORDS[range as keyof typeof NET_RANGE_WORDS] ?? ''}`
          }
          actions={
            <Segmented
              label="Range"
              value={range}
              onChange={setRange}
              options={NET_RANGES.map(r => ({ value: r.key, label: r.key === 'all' ? 'All' : r.key.toUpperCase() }))}
            />
          }
        >
          {series.loading && chart.length < 2 ? (
            <Skeleton className="h-[260px] rounded-xl" />
          ) : (
            <AreaTrend data={chart} height={260} valueLabel="Net worth" empty={NET_EMPTY} />
          )}
        </Panel>
        <Panel
          className="col-span-4 d-side"
          title="Next 30 days"
          actions={
            <Btn
              size="sm"
              variant="ghost"
              iconRight={<IChevronRight size={14} />}
              onClick={() => navigate('/insights/forecast')}
            >
              Forecast
            </Btn>
          }
          flush
        >
          {!forecast ? (
            <RowsSkeleton rows={5} />
          ) : forecast.events.length === 0 ? (
            <Empty art="calendar" size="sm" title="Nothing due" />
          ) : (
            <div className="py-1">
              {forecast.events.slice(0, 6).map(e => {
                const cat = e.category ? catMap[e.category] : null
                const acct = acctMap[e.name] ?? (e.account ? acctMap[e.account] : null)
                const d = new Date(e.date)
                return (
                  <div key={e.key} className="flex items-center gap-3 h-11 px-4">
                    <span className="w-9 shrink-0 text-center leading-tight">
                      <span className="block text-11 font-semibold text-[var(--d-text-3)]">
                        {d.toLocaleDateString('en-PH', { month: 'short' })}
                      </span>
                      <span className="block text-14 font-semibold text-[var(--d-text)] d-num">{d.getDate()}</span>
                    </span>
                    {e.kind === 'card' || e.kind === 'loan' ? (
                      <AccountTile account={acct ?? { name: e.name }} size="sm" />
                    ) : (
                      <CategoryTile cat={cat ?? { name: e.name, color: QUIET }} size="sm" />
                    )}
                    <span className="flex-1 min-w-0">
                      <span className="block truncate text-13 font-medium text-[var(--d-text)]">{e.name}</span>
                      <span className="block truncate text-11 text-[var(--d-text-3)]">
                        {e.overdue ? (
                          <span className="d-neg font-medium">Overdue</span>
                        ) : e.kind === 'card' ? (
                          'Card statement'
                        ) : e.kind === 'loan' ? (
                          'Loan payment'
                        ) : e.learned ? (
                          'Usual pay'
                        ) : (
                          (e.account ?? '')
                        )}
                      </span>
                    </span>
                    <span className={`d-num text-13 font-semibold ${e.sign > 0 ? 'd-pos' : ''}`}>
                      {e.sign > 0 ? '+' : '−'}
                      {fmt(Math.abs(e.amount))}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-12 gap-5">
        <Panel
          className="col-span-7 xl:col-span-8"
          title="Recent"
          actions={
            <Btn
              size="sm"
              variant="ghost"
              iconRight={<IChevronRight size={14} />}
              onClick={() => navigate('/transactions')}
            >
              See all
            </Btn>
          }
          flush
        >
          <DataTable
            label="Recent transactions"
            rows={recent}
            rowKey={t => t.id!}
            onRowClick={t => navigate(`/transactions?tx=${t.id}`)}
            empty={loading ? <RowsSkeleton rows={5} /> : <Empty art="ledger" size="sm" title="No transactions yet" />}
            columns={[
              {
                key: 'date',
                header: 'Date',
                width: 96,
                render: t => <span className="d-cell-muted d-num whitespace-nowrap">{shortDate(t.date)}</span>,
              },
              { key: 'desc', header: 'Description', render: t => <TxDescription tx={t} catMap={catMap} /> },
              {
                key: 'cat',
                header: 'Category',
                width: 150,
                optional: true,
                render: t => <TxCategoryText tx={t} catMap={catMap} />,
              },
              { key: 'amt', header: 'Amount', width: 130, align: 'right', render: t => <TxAmount tx={t} /> },
            ]}
          />
        </Panel>

        {/* As tall as the transactions beside it: the panel stretches to the
            row, and its categories spread evenly into the room. */}
        <div className="col-span-5 xl:col-span-4 flex flex-col gap-5 min-w-0">
          <Panel
            className="flex-1 flex flex-col"
            bodyClassName="flex-1 flex flex-col"
            title="Budget"
            meta={budget.total ? `${Math.round(budget.pct)}% used` : null}
            actions={
              <Btn
                size="sm"
                variant="ghost"
                iconRight={<IChevronRight size={14} />}
                onClick={() => navigate('/budget')}
              >
                See all
              </Btn>
            }
          >
            {budget.total === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <Empty
                  art="gauge"
                  size="sm"
                  title="No limits set"
                  body="Give a category a monthly limit to track it here."
                  action={
                    <Btn size="sm" onClick={() => navigate('/settings/budgets')}>
                      Set limits
                    </Btn>
                  }
                />
              </div>
            ) : (
              <>
                {/* The phone's Budget gauge: the month's spending as a fan
                    of ticks, the amount inside it. Five columns of twelve
                    below 1280px, so the fan has room for its figure. Full
                    width: in the panel's column its auto margins would
                    otherwise shrink it to nothing. */}
                <BudgetGauge
                  className="mt-1 d-gauge shrink-0 w-full"
                  accent={accentColor}
                  pct={budget.pct}
                  amount={fmt(budget.spent)}
                  leftNote={`${fmt(Math.abs(budget.total - budget.spent))} ${budget.spent > budget.total ? 'over' : 'left'}`}
                  rightNote={`${fmt(budget.total)} limit`}
                />
                <div className="mt-4 flex-1 flex flex-col justify-evenly gap-3">
                  {budget.rows.slice(0, 4).map(c => {
                    const pct = usedPct(c)
                    return (
                      <Link key={c.id} to={`/categories/${encodeURIComponent(c.name)}`} className="block group">
                        <div className="flex items-center justify-between gap-2 mb-1 text-12">
                          <span className="flex items-center gap-1.5 min-w-0 text-[var(--d-text)] group-hover:underline underline-offset-2">
                            <span className="d-swatch rounded-full" style={{ background: c.color }} />
                            <span className="truncate">{c.name}</span>
                          </span>
                          <span className="d-num text-[var(--d-text-3)]">
                            {fmt(c.spent)} / {fmt(c.budget)}
                          </span>
                        </div>
                        <Progress value={pct} color={pct > 100 ? 'var(--d-neg)' : c.color} />
                      </Link>
                    )
                  })}
                </div>
              </>
            )}
          </Panel>
        </div>
      </div>
      <p className="mt-6 text-12 text-[var(--d-text-3)]">
        Figures in {base}. Net worth counts every account at today’s rate.
      </p>
      {noteOpen && (
        <Suspense fallback={null}>
          <StandingNote onClose={() => setNoteOpen(false)} />
        </Suspense>
      )}
    </Page>
  )
}

/** Net worth over time, before there is any. */
const NET_EMPTY = { title: 'No history yet' }

/**
 * The last place in the row of cards when there are more accounts than fit:
 * a card's own shape, with the accounts that did not fit stacked on it, so it
 * reads as the rest of the row and not as an empty slot.
 */
interface MoreAccountsProps {
  hidden: Account[]
}

function MoreAccounts({ hidden }: MoreAccountsProps) {
  const shown = hidden.slice(0, 3)
  const rest = hidden.length - shown.length
  return (
    <Link
      to="/accounts"
      className="d-card-all"
      style={{ aspectRatio: '1.586' }}
      aria-label={`View all accounts, ${hidden.length} more`}
    >
      <span className="d-card-all-stack" aria-hidden="true">
        {shown.map(a => (
          <AccountTile key={a.id} account={a} size="sm" />
        ))}
        {/* The count is drawn by CSS (pro.css, ::before) rather than written:
            the link's name has to hold its visible text, and "+2" ahead of
            "View all accounts" would be read as part of it. */}
        {rest > 0 && <span className="d-tile d-tile-sm d-card-all-rest" data-rest={`+${rest}`} />}
      </span>
      <span className="d-card-all-foot">
        <span className="min-w-0">
          <span className="d-card-all-title">View all accounts</span>{' '}
          <span className="d-card-all-sub">{hidden.length} more</span>
        </span>
        <span className="d-card-all-go" aria-hidden="true">
          <IChevronRight size={16} />
        </span>
      </span>
    </Link>
  )
}

/** One of the piles along the foot of the net worth card. */
interface PileProps {
  label: string
  value: number
  owed?: boolean
  loading?: boolean
  /** One of the two a narrower window shows. */
  narrow?: boolean
}

function Pile({ label, value, owed = false, loading = false, narrow = true }: PileProps) {
  // Up to four to a row: a six-figure debt steps its type down rather than losing its end (ui/fitText).
  const fitRef = useFitText<HTMLDivElement>(11)
  return (
    <div className={cx('min-w-0', !narrow && 'max-[1360px]:hidden')}>
      <div className="text-12 font-medium text-white/65 truncate">{label}</div>
      <div ref={fitRef} className="mt-1 text-14 font-semibold d-num truncate text-white">
        {loading ? '—' : `${owed && value ? '−' : ''}${fmt(Math.abs(value || 0))}`}
      </div>
    </div>
  )
}

/**
 * How many columns of at least `min` px fit in an element, kept up to date
 * as it resizes.
 */
function useColumns(min: number, gap: number): [React.RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement | null>(null)
  const [cols, setCols] = useState(5)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = () => setCols(Math.max(2, Math.floor((el.clientWidth + gap) / (min + gap))))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [min, gap])
  return [ref, cols]
}
