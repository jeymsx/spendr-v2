import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Routes, Route, useLocation } from 'react-router-dom'

import SyncManager from '@/app/providers/SyncManager'
import db from '@/db/db'
import Dashboard from '@/features/home/components/Dashboard'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import AppLayout from './AppLayout'
// Dashboard stays eager: it is the landing route, so lazy-loading it would add
// a chunk round-trip in front of first paint for the most common path.

// Everything else is split out. This keeps the heavy, rarely-mounted deps out of
// the initial bundle: recharts (Insights), papaparse (ImportWizard),
// dnd-kit + react-image-crop (Accounts, Settings).
const AddExpense   = lazy(() => import('@/features/logging/components/AddExpense'))
const AddInflow    = lazy(() => import('@/features/logging/components/AddInflow'))
const Transfer     = lazy(() => import('@/features/logging/components/Transfer'))
const Transactions = lazy(() => import('@/features/transactions/components/Transactions'))
const RecentlyDeleted = lazy(() => import('@/features/transactions/components/RecentlyDeleted'))
const Insights     = lazy(() => import('@/features/insights/components/Insights'))
const InsightsTrend    = lazy(() => import('@/features/insights/components/TrendPage'))
const InsightsExpenses = lazy(() => import('@/features/insights/components/ExpensesPage'))
const InsightsAccounts = lazy(() => import('@/features/insights/components/AccountsPage'))
const InsightsNetWorth = lazy(() => import('@/features/insights/components/NetWorthPage'))
const InsightsForecast = lazy(() => import('@/features/insights/components/ForecastPage'))
const ForecastSettings = lazy(() => import('@/features/insights/components/ForecastSettings'))
const TrendSettings    = lazy(() => import('@/features/insights/components/TrendSettings'))
const Accounts     = lazy(() => import('@/features/accounts/components/Accounts'))
const AccountDetail = lazy(() => import('@/features/accounts/components/AccountDetail'))
const AccountNew    = lazy(() => import('@/features/accounts/components/AccountNew'))
const AccountEdit   = lazy(() => import('@/features/accounts/components/AccountEdit'))
const StatementHistory = lazy(() => import('@/features/accounts/components/StatementHistory'))
const Budget        = lazy(() => import('@/features/budget/components/Budget'))
const CategoryDetail = lazy(() => import('@/features/categories/components/CategoryDetail'))
const Debts        = lazy(() => import('@/features/debts/components/Debts'))
const EditTransaction = lazy(() => import('@/features/transactions/components/EditTransaction'))
const PersonDetail = lazy(() => import('@/features/debts/components/PersonDetail'))
const Goals        = lazy(() => import('@/features/goals/components/Goals'))
const Wishlist     = lazy(() => import('@/features/wishlist/components/Wishlist'))
const WishForm     = lazy(() => import('@/features/wishlist/components/WishForm'))
const GoalDetail   = lazy(() => import('@/features/goals/components/GoalDetail'))
const Recurring    = lazy(() => import('@/features/recurring/components/Recurring'))
const RecurringDetail = lazy(() => import('@/features/recurring/components/RecurringDetail'))
const RecurringForm   = lazy(() => import('@/features/recurring/components/RecurringForm'))
const Achievements = lazy(() => import('@/features/achievements/components/Achievements'))
const Notifications = lazy(() => import('@/features/notifications/components/Notifications'))
const Recap        = lazy(() => import('@/features/recap/components/RecapPage'))
const YearWrapped  = lazy(() => import('@/features/recap/components/year/YearPage'))
const Settings     = lazy(() => import('@/features/settings/components/Settings'))
const SettingsAccent = lazy(() => import('@/features/settings/components/SettingsAccent'))
// Named exports, because both share their implementation with the desktop
// modal that lives in the same file - see CategoryManager / BudgetManager.
const SettingsCategories = lazy(() => import('@/features/settings/components/Settings').then(m => ({ default: m.CategoriesPage })))
const SettingsBudgets    = lazy(() => import('@/features/settings/components/Settings').then(m => ({ default: m.BudgetsPage })))
const SettingsRates      = lazy(() => import('@/features/settings/components/Rates'))
const SettingsPreferences = lazy(() => import('@/features/settings/components/Preferences'))
const SettingsSync       = lazy(() => import('@/features/settings/components/Sync'))
const SettingsReports    = lazy(() => import('@/features/reports/components/Reports'))
const SettingsBackup     = lazy(() => import('@/features/backup/components/BackupRestore'))
const SettingsChangelog  = lazy(() => import('@/features/settings/components/Changelog'))
const SettingsFeedback   = lazy(() => import('@/features/feedback/components/Feedback'))
const DesignSystem       = lazy(() => import('@/features/designSystem/components/DesignSystem'))
const SettingsAppLock    = lazy(() => import('@/features/lock/components/AppLock'))
const SettingsProfile    = lazy(() => import('@/features/settings/components/Profile').then(m => ({ default: m.ProfilePage })))
const SettingsTemplates  = lazy(() => import('@/features/settings/components/Settings').then(m => ({ default: m.TemplatesPage })))
const ImportWizard = lazy(() => import('@/features/import/components/ImportWizard'))
const HelpHome     = lazy(() => import('@/features/help/components/Help'))
const HelpTopic    = lazy(() => import('@/features/help/components/Help').then(m => ({ default: m.HelpTopicPage })))
const HelpArticle  = lazy(() => import('@/features/help/components/Help').then(m => ({ default: m.HelpArticlePage })))
const Notes        = lazy(() => import('@/features/notes/components/Notes'))
const NoteEditor   = lazy(() => import('@/features/notes/components/NoteEditor'))
const NotesDeleted = lazy(() => import('@/features/notes/components/NotesDeleted'))
const Onboarding   = lazy(() => import('@/features/onboarding/components/Onboarding'))
const Login        = lazy(() => import('@/features/auth/components/Login'))

// ── Shared spinner ─────────────────────────────────────────────────────────────

function LoadingScreen() {
  return (
    <div data-booting="true" className="min-h-screen flex items-center justify-center bg-page">
      <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  )
}

// ── Onboarding guard ───────────────────────────────────────────────────────────
// Redirects to /onboarding until meta 'onboarded' is truthy.

export function OnboardingGuard() {
  // db.meta.get() returns `undefined` for missing keys AND useLiveQuery starts
  // with `undefined` while the query is in-flight — use null as the "not found"
  // sentinel so we can tell the two apart.
  const meta = useLiveQuery(async () => (await db.meta.get('onboarded')) ?? null, [], undefined)
  const { pathname } = useLocation()
  if (meta === undefined) return <LoadingScreen />
  // The design system needs no ledger: on a dev server it opens in a browser
  // that has never been set up, rather than sending its developer through setup.
  const designSystem = import.meta.env.DEV && pathname.startsWith('/design-system')
  if (!meta?.value && !designSystem) return <Navigate to="/onboarding" replace />
  return <Outlet />
}

// ── Routes ─────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    // Outer boundary covers the routes rendered outside AppLayout (/login,
    // /onboarding). Pages inside AppLayout suspend against its own inner
    // boundary instead, so the navbar never unmounts on navigation.
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        {/* Public */}
        <Route path="/login"      element={<Login />} />
        <Route path="/onboarding" element={<Onboarding />} />

        {/* App — offline-first; SyncManager activates only when signed in */}
        <Route element={<SyncManager />}>
          <Route element={<OnboardingGuard />}>
            <Route element={<AppLayout />}>
              <Route path="/"             element={<Dashboard />} />
              <Route path="/expense"      element={<AddExpense />} />
              <Route path="/inflow"       element={<AddInflow />} />
              <Route path="/transfer"     element={<Transfer />} />
              <Route path="/transactions/:id/edit" element={<EditTransaction />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/transactions/deleted" element={<RecentlyDeleted />} />
              <Route path="/insights"     element={<Insights />} />
              {/* What the Insights cards open. They share its period
                  (features/insights/lib/period.ts), so each opens on the month
                  the overview was showing. */}
              <Route path="/insights/trend"     element={<InsightsTrend />} />
              <Route path="/insights/expenses"  element={<InsightsExpenses />} />
              <Route path="/insights/accounts"  element={<InsightsAccounts />} />
              <Route path="/insights/net-worth" element={<InsightsNetWorth />} />
              <Route path="/insights/forecast"  element={<InsightsForecast />} />
              <Route path="/insights/forecast/settings" element={<ForecastSettings />} />
              <Route path="/insights/trend/settings" element={<TrendSettings />} />
              <Route path="/budget"       element={<Budget />} />
              {/* The name, not an id. A transaction stores its category as a
                  string, so the name is the key the whole app already joins
                  on - and it means a deleted category's history is still
                  reachable by its own URL. Encoded at the call site, because
                  a category may be called "Food & Drink". */}
              <Route path="/categories/:name" element={<CategoryDetail />} />
              <Route path="/accounts"     element={<Accounts />} />
              <Route path="/accounts/new" element={<AccountNew />} />
              <Route path="/accounts/:id" element={<AccountDetail />} />
              <Route path="/accounts/:id/edit" element={<AccountEdit />} />
              <Route path="/accounts/:id/statements" element={<StatementHistory />} />
              <Route path="/debts"        element={<Debts />} />
              <Route path="/debts/person/:key" element={<PersonDetail />} />
              <Route path="/goals"        element={<Goals />} />
              <Route path="/goals/:id"    element={<GoalDetail />} />
              <Route path="/wishlist"     element={<Wishlist />} />
              <Route path="/wishlist/:id" element={<WishForm />} />
              <Route path="/recurring"    element={<Recurring />} />
              {/* Before /recurring/:id, or "new" matches as an id. */}
              <Route path="/recurring/new" element={<RecurringForm />} />
              <Route path="/recurring/:id/edit" element={<RecurringForm />} />
              <Route path="/recurring/:id" element={<RecurringDetail />} />
              <Route path="/achievements" element={<Achievements />} />
              {/* The old address, from notifications and links already out there. */}
              <Route path="/badges"       element={<Navigate to="/achievements?tab=badges" replace />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/recap"        element={<Recap />} />
              <Route path="/recap/:month" element={<Recap />} />
              {/* The yearly Wrapped: /wrapped is last year's, from January 1. */}
              <Route path="/wrapped"       element={<YearWrapped />} />
              <Route path="/wrapped/:year" element={<YearWrapped />} />
              <Route path="/settings"     element={<Settings />} />
              <Route path="/settings/preferences" element={<SettingsPreferences />} />
              <Route path="/settings/sync"       element={<SettingsSync />} />
              <Route path="/settings/reports"    element={<SettingsReports />} />
              <Route path="/settings/backup"     element={<SettingsBackup />} />
              <Route path="/settings/changelog"  element={<SettingsChangelog />} />
              {/* The developer's inbox of reports; anyone else is sent back to Settings. */}
              <Route path="/settings/feedback"   element={<SettingsFeedback />} />
              {/* The developer's design system; anyone else is sent back to Settings. */}
              <Route path="/design-system"       element={<DesignSystem />} />
              <Route path="/design-system/:slug" element={<DesignSystem />} />
              <Route path="/settings/app-lock"   element={<SettingsAppLock />} />
              <Route path="/settings/accent" element={<SettingsAccent />} />
              <Route path="/settings/categories" element={<SettingsCategories />} />
              <Route path="/settings/budgets"    element={<SettingsBudgets />} />
              <Route path="/settings/rates"      element={<SettingsRates />} />
              <Route path="/settings/profile"    element={<SettingsProfile />} />
              <Route path="/settings/templates"  element={<SettingsTemplates />} />
              <Route path="/import"       element={<ImportWizard />} />
              {/* The help centre (features/help/lib/help.ts). /help/<id> is an answer: the same
                  address the website gives it. */}
              <Route path="/help"                 element={<HelpHome />} />
              <Route path="/help/topic/:topicId"  element={<HelpTopic />} />
              <Route path="/help/:articleId"      element={<HelpArticle />} />
              {/* Notes. Before /notes/:id, or "deleted" matches as an id. */}
              <Route path="/notes"         element={<Notes />} />
              <Route path="/notes/deleted" element={<NotesDeleted />} />
              <Route path="/notes/:id"     element={<NoteEditor />} />
              {/* An address that is no page - a typed or old link - lands on
                  Home rather than an empty screen with no way out. */}
              <Route path="*"             element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}
