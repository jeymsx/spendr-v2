import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import useHomeBudget from '@/features/home/hooks/useHomeBudget'
import useHomeLedger from '@/features/home/hooks/useHomeLedger'
import useHomeNetWorth from '@/features/home/hooks/useHomeNetWorth'
import useHomeUpcoming from '@/features/home/hooks/useHomeUpcoming'
import useHomeWrapped from '@/features/home/hooks/useHomeWrapped'
import useQuickActionCounts from '@/features/home/hooks/useQuickActionCounts'
import useRecentTransactions from '@/features/home/hooks/useRecentTransactions'
import useWalletCurrency from '@/features/home/hooks/useWalletCurrency'
import useWalletState from '@/features/home/hooks/useWalletState'
import { combinedParentBalances } from '@/features/home/lib/homeAccounts'
import { pileTilesFor } from '@/features/home/lib/pileTiles'
import LeftSheet from '@/features/payday/components/LeftSheet'
import LeftToSpendCard from '@/features/payday/components/LeftToSpendCard'
import PlanSheet from '@/features/payday/components/plan/PlanSheet'
import useLeftToSpend from '@/features/payday/hooks/useLeftToSpend'
import usePlanLink from '@/features/payday/hooks/usePlanLink'
import LazyWrappedCard from '@/features/recap/components/LazyWrappedCard'
import { YearWrappedCard } from '@/features/recap/components/year/YearWrappedEntry'
import { isIncomeRecurring } from '@/features/recurring/lib/recurring'
import WeekLink from '@/features/week/components/WeekLink'
import { useTheme } from '@/shared/providers/ThemeContext'

import AccountsRail from './dashboard/AccountsRail'
import DashboardHeader from './dashboard/DashboardHeader'
import DashboardSheets from './dashboard/DashboardSheets'
import RecentSection from './dashboard/RecentSection'
import TemplatesRail from './dashboard/TemplatesRail'
import WalletCard from './dashboard/WalletCard'
import QuickActions from './QuickActions'
import { getContextHint } from './Shared'
import DashboardSkeleton from './Skeleton'
import UpcomingSection from './Upcoming'

import type { Template } from '@/types'

// ── Main component ─────────────────────────────────────────────────────────────

export interface DashboardProps {
  /** Where the sections go: one column on the phone, two on the desktop
   *  (src/features/home/components/desktop/WebHome.tsx). */
  layout?: 'phone' | 'desktop'
}

export default function Dashboard({ layout = 'phone' }: DashboardProps = {}) {
  const navigate = useNavigate()
  const { accentColor, theme } = useTheme()
  const wallet = useWalletState()
  const [accountsHidden, setAccountsHidden] = useState(false)
  const [quickTemplate, setQuickTemplate] = useState<Template | null>(null)
  const [quickConfirmOpen, setQuickConfirmOpen] = useState(false)
  // Where you stand, in a few sentences: found by tapping the greeting (components/standing).
  const [noteOpen, setNoteOpen] = useState(false)
  // What left to spend is made of.
  const [leftOpen, setLeftOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  usePlanLink(() => setPlanOpen(true))

  // ── Live queries ─────────────────────────────────────────────────────────────
  const {
    accounts,
    categories,
    debts,
    recurring,
    txAll,
    userMeta,
    templates,
    goalRows,
    wishRows,
    rolloverDefault,
    netWorthMode,
  } = useHomeLedger()

  const { wrappedDays, recapMonth, wrappedMonth, storyYear, yearReady } = useHomeWrapped()

  // ── Derived values ────────────────────────────────────────────────────────────
  const { baseCurrency, rates, viewOptions, shownCurrency, cycleCurrency, separated, inScope } =
    useWalletCurrency(netWorthMode)

  const parentCombinedBal = useMemo(
    () => combinedParentBalances(accounts, baseCurrency, rates),
    [accounts, baseCurrency, rates],
  )

  const { recentTx, recentRows } = useRecentTransactions(txAll, layout)

  const budgetCategories = useHomeBudget(txAll, categories, rolloverDefault, recurring)

  const upcomingRecurring = useMemo(
    () =>
      (recurring || [])
        // Bills and transfers: both are something to do on the day. Pay is not.
        .filter(r => r.active && r.nextDate && !isIncomeRecurring(r))
        .sort((a, b) => (a.nextDate ?? '').localeCompare(b.nextDate ?? ''))
        .slice(0, 3),
    [recurring],
  )

  const catMap = useMemo(() => Object.fromEntries((categories || []).map(c => [c.name, c])), [categories])

  const creditStmtMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof getCreditStatus>> = {}
    ;(accounts || [])
      .filter(a => a.type === 'credit')
      .forEach(acct => {
        map[acct.name] = getCreditStatus(acct, txAll || [])
      })
    return map
  }, [accounts, txAll])

  const { forecast, upcomingItems } = useHomeUpcoming(accounts, catMap)
  const left = useLeftToSpend()

  const actionCounts = useQuickActionCounts({
    recurring,
    debts,
    goalRows,
    accounts,
    wishRows,
    baseCurrency,
    rates,
  })

  const { nwDebts, breakdown, otherTotals } = useHomeNetWorth({
    accounts,
    txAll,
    shownCurrency,
    baseCurrency,
    rates,
    creditStmtMap,
    separated,
    inScope,
    viewOptions,
  })

  const netWorth = breakdown.total
  const unconverted = breakdown.missing
  const pileTiles = pileTilesFor(breakdown, wallet.walletSide)

  const userMetaLoaded = userMeta !== undefined
  const userName = userMeta?.value || 'there'

  /* The figures roll from what you last saw - see ui/RollingNumber. This used
     to count up from zero with a hook that set state every frame, which
     re-rendered the whole home screen sixty times a second for a second. It
     also never ran: it fired while the page was still loading, counted 0 to
     0, and jumped when the real figure arrived. */

  // ── Loading skeleton ──────────────────────────────────────────────────────────
  /* The Wrapped card waits with the rest on the days it shows: arriving
     after the page had drawn, it pushed the budget and everything under it
     down under a reader's thumb. */
  /* The forecast and the counted debts wait with the rest: arriving a frame
     later they moved the net worth and pushed Recent down under a thumb. */
  if (
    accounts === undefined ||
    txAll === undefined ||
    !nwDebts.ready ||
    !forecast ||
    !left ||
    rolloverDefault === undefined ||
    (wrappedDays && recapMonth === undefined)
  ) {
    return <DashboardSkeleton />
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  /* Each section on its own, so the desktop can place them in two columns
     (src/features/home/components/desktop/WebHome.tsx). The phone draws them in this order, one
     under the other, exactly as it always has. */
  const header = (
    <DashboardHeader
      userMetaLoaded={userMetaLoaded}
      userName={userName}
      hint={getContextHint(txAll, budgetCategories, upcomingRecurring)}
      onGreeting={() => setNoteOpen(true)}
      onSettings={() => navigate('/settings')}
    />
  )
  const walletSection = (
    <WalletCard
      wallet={wallet}
      accentColor={accentColor}
      theme={theme}
      viewOptions={viewOptions}
      shownCurrency={shownCurrency}
      cycleCurrency={cycleCurrency}
      netWorth={netWorth}
      separated={separated}
      otherTotals={otherTotals}
      unconverted={unconverted}
      pileTiles={pileTiles}
    />
  )
  const accountsSection = (
    <AccountsRail
      accounts={accounts}
      layout={layout}
      accountsHidden={accountsHidden}
      onToggleHidden={() => setAccountsHidden(h => !h)}
      parentCombinedBal={parentCombinedBal}
      creditStmtMap={creditStmtMap}
      onOpenAccount={id => navigate(`/accounts/${id}`)}
    />
  )
  const quickActions = (
    <>
      <QuickActions counts={actionCounts} />
    </>
  )
  const wrappedSection = (
    <>
      {yearReady ? (
        <YearWrappedCard year={storyYear} className="px-5 mt-8" />
      ) : (
        wrappedMonth && <LazyWrappedCard month={wrappedMonth} className="px-5 mt-8" />
      )}
    </>
  )
  /* Where the budget's card was: one number until the next payday. The Budget
     page is a door in the row above. */
  const leftSection = (
    <>
      <LeftToSpendCard l={left} onOpen={() => setLeftOpen(true)} onPlan={() => setPlanOpen(true)} />
      <LeftSheet
        open={leftOpen}
        onClose={() => setLeftOpen(false)}
        l={left}
        onPlan={() => {
          setLeftOpen(false)
          setPlanOpen(true)
        }}
      />
      <PlanSheet open={planOpen} onClose={() => setPlanOpen(false)} />
    </>
  )
  const templatesSection = (
    <TemplatesRail
      templates={templates}
      categories={categories}
      onPick={tpl => {
        setQuickTemplate(tpl)
        setTimeout(() => setQuickConfirmOpen(true), 0)
      }}
    />
  )
  const upcomingSection = (
    <>
      <UpcomingSection forecast={forecast} items={upcomingItems} />
    </>
  )
  const recentSection = <RecentSection recentTx={recentTx} recentRows={recentRows} catMap={catMap} layout={layout} />
  const templateSheet = (
    <DashboardSheets
      quickConfirmOpen={quickConfirmOpen}
      onCloseQuickConfirm={() => setQuickConfirmOpen(false)}
      quickTemplate={quickTemplate}
      noteOpen={noteOpen}
      onCloseNote={() => setNoteOpen(false)}
    />
  )

  if (layout === 'desktop') {
    return (
      <div className="home-desktop">
        {header}
        <div className="home-columns">
          <div className="home-column">
            {walletSection}
            {accountsSection}
            {recentSection}
          </div>
          <div className="home-column">
            {wrappedSection}
            {upcomingSection}
            {leftSection}
            {templatesSection}
          </div>
        </div>
        {templateSheet}
        <WeekLink />
      </div>
    )
  }

  return (
    <div className="min-h-full pb-4">
      {header}
      {walletSection}
      {accountsSection}
      {quickActions}
      {wrappedSection}
      {leftSection}
      {templatesSection}
      {upcomingSection}
      {recentSection}
      {templateSheet}
      <WeekLink />
    </div>
  )
}
