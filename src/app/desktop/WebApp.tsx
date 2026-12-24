import { lazy, Suspense, useState } from 'react'
import { Routes, Route, Navigate, useLocation, matchPath } from 'react-router-dom'

import { OnboardingGuard } from '@/app/phone/App'
import SyncManager from '@/app/providers/SyncManager'
import Page from '@/shared/ui/desktop/Page'
import LoadingScreen from '@/shared/ui/LoadingScreen'

import AskHere from './AskHere'
import PhonePage from './PhonePage'
import WebLayout from './WebLayout'
import { NotesIndex } from './WebSections'
import WebToaster from './WebToaster'
// The desktop's own styles: loaded with this bundle only, so a phone never
// downloads them.
import './web.css'
import './pro.css'

/**
 * The desktop app: every route the phone has, as a desktop page of its own
 * (web/pages, laid out by shared/ui/desktop/Page) or as the phone's page in the
 * desktop's frame (PhonePage, RouteDrawer). Either way it reads the same
 * tables and syncs through the same SyncManager, so there is never a second
 * version of what a page does - only of where it sits.
 *
 * Addresses mirror App.tsx exactly, so a notification's link, a bookmark, or
 * switching layouts mid-page lands on the same thing in either.
 */

// Public routes are full-screen flows in both UIs, used unchanged.
/* The desktop's own sign-in (two halves); the phone's is centred. */
const Login = lazy(() => import('@/features/auth/components/desktop/WebLogin'))
const Onboarding = lazy(() => import('@/features/onboarding/components/Onboarding'))

const WebHome = lazy(() => import('@/features/home/components/desktop/WebHome'))
const WebImport = lazy(() => import('@/features/import/components/desktop/WebImport'))

const WebTransactions = lazy(() => import('@/features/transactions/components/desktop/WebTransactions'))
const RecentlyDeleted = lazy(() => import('@/features/transactions/components/desktop/WebRecentlyDeleted'))
const EditTransaction = lazy(() => import('@/features/transactions/components/EditTransaction'))
const AddExpense = lazy(() => import('@/features/logging/components/AddExpense'))
const AddInflow = lazy(() => import('@/features/logging/components/AddInflow'))
const Transfer = lazy(() => import('@/features/logging/components/Transfer'))

const WebInsights = lazy(() => import('@/features/insights/components/desktop/WebInsights'))
/* A phone form or list as a panel over the page it belongs to. */
const RouteDrawer = lazy(() => import('./RouteDrawer'))
const ForecastSettings = lazy(() => import('@/features/insights/components/ForecastSettings'))
const TrendSettings = lazy(() => import('@/features/insights/components/TrendSettings'))

const WebAccounts = lazy(() => import('@/features/accounts/components/desktop/WebAccounts'))
const WebAccountDetail = lazy(() => import('@/features/accounts/components/desktop/WebAccountDetail'))
const AccountNew = lazy(() => import('@/features/accounts/components/AccountNew'))
const AccountEdit = lazy(() => import('@/features/accounts/components/AccountEdit'))
const StatementHistory = lazy(() => import('@/features/accounts/components/StatementHistory'))
const WebBudget = lazy(() => import('@/features/budget/components/desktop/WebBudget'))
const WebCategory = lazy(() => import('@/features/categories/components/desktop/WebCategory'))
const WebTag = lazy(() => import('@/features/tags/components/desktop/WebTag'))
const WebDebtPerson = lazy(() => import('@/features/debts/components/desktop/WebDebtPerson'))
const WebGoal = lazy(() => import('@/features/goals/components/desktop/WebGoal'))
const WebGoals = lazy(() => import('@/features/goals/components/desktop/WebGoals'))
const WebWishlist = lazy(() => import('@/features/wishlist/components/desktop/WebWishlist'))
const WishForm = lazy(() => import('@/features/wishlist/components/WishForm'))
const WebRecurring = lazy(() => import('@/features/recurring/components/desktop/WebRecurring'))
const WebDebts = lazy(() => import('@/features/debts/components/desktop/WebDebts'))
const WebRecurringItem = lazy(() => import('@/features/recurring/components/desktop/WebRecurringItem'))
const RecurringForm = lazy(() => import('@/features/recurring/components/RecurringForm'))

const WebNotifications = lazy(() => import('@/features/notifications/components/desktop/WebNotifications'))
const NoteEditor = lazy(() => import('@/features/notes/components/NoteEditor'))
const NotesDeleted = lazy(() => import('@/features/notes/components/NotesDeleted'))
const WebAchievements = lazy(() => import('@/features/achievements/components/desktop/WebAchievements'))
const Recap = lazy(() => import('@/features/recap/components/RecapPage'))
const YearWrapped = lazy(() => import('@/features/recap/components/year/YearPage'))

const WebSettings = lazy(() => import('@/features/settings/components/desktop/WebSettings'))
const WebHelp = lazy(() => import('@/features/help/components/desktop/WebHelp'))
const WebDesignSystem = lazy(() => import('@/features/designSystem/components/desktop/WebDesignSystem'))
const WebNotes = lazy(() => import('@/features/notes/components/desktop/WebNotes'))
const SettingsOverview = lazy(() => import('@/features/settings/components/desktop/WebSettingsOverview'))
const SettingsAccent = lazy(() => import('@/features/settings/components/desktop/WebSettingsAccent'))
const SettingsPolicy = lazy(() => import('@/features/settings/components/desktop/WebSettingsPolicy'))
const SettingsPrefsDesk = lazy(() => import('@/features/settings/components/desktop/WebSettingsPreferences'))
const SettingsCategories = lazy(() =>
  import('@/features/categories/components/Categories').then(m => ({ default: m.CategoriesPage })),
)
const SettingsBudgets = lazy(() =>
  import('@/features/budget/components/Budgets').then(m => ({ default: m.BudgetsPage })),
)
const SettingsTemplates = lazy(() =>
  import('@/features/logging/components/Templates').then(m => ({ default: m.TemplatesPage })),
)
const SettingsRates = lazy(() => import('@/features/settings/components/Rates'))
const SettingsSync = lazy(() => import('@/features/settings/components/Sync'))
const SettingsReports = lazy(() => import('@/features/reports/components/Reports'))
const SettingsBackup = lazy(() => import('@/features/backup/components/BackupRestore'))
const SettingsChangelog = lazy(() => import('@/features/settings/components/Changelog'))
const SettingsTidy = lazy(() => import('@/features/tidy/components/TidyPage'))
const SettingsFeedback = lazy(() => import('@/features/feedback/components/Feedback'))
const SettingsProfile = lazy(() =>
  import('@/features/settings/components/Profile').then(m => ({ default: m.ProfilePage })),
)

/* The forms and settings that open as panels over a page. Opened from a page
   (an account's Transfer, a card's Pay, a link, Forecast's settings icon),
   the page you were on stays underneath and live - mounted, so it keeps its
   scroll - rather than being drawn again beneath the panel; opened cold (a
   reload, a bookmark), the page the panel belongs to is drawn under it
   (each one's own route, below). */
const FORM_ROUTES = [
  { path: '/expense', label: 'Add expense', el: <AddExpense /> },
  { path: '/inflow', label: 'Add income', el: <AddInflow /> },
  { path: '/transfer', label: 'Transfer', el: <Transfer /> },
  { path: '/transactions/:id/edit', label: 'Edit transaction', el: <EditTransaction /> },
  { path: '/accounts/new', label: 'New account', el: <AccountNew />, width: 600 },
  { path: '/accounts/:id/edit', label: 'Edit account', el: <AccountEdit /> },
  { path: '/accounts/:id/statements', label: 'Statement history', el: <StatementHistory /> },
  { path: '/insights/forecast/settings', label: 'Forecast settings', el: <ForecastSettings /> },
  { path: '/insights/trend/settings', label: 'Trend settings', el: <TrendSettings /> },
  { path: '/recurring/new', label: 'New recurring', el: <RecurringForm /> },
  { path: '/recurring/:id/edit', label: 'Edit recurring', el: <RecurringForm /> },
  { path: '/wishlist/:id', label: 'Wish', el: <WishForm /> },
]

export default function WebApp() {
  /* While a form is open, the routes below render the page that was open
     before it (`page`), and the form is a panel over it - the
     background-location pattern. A form opened with nothing before it
     renders over its fallback page instead (its own route, below). */
  const location = useLocation()
  const onForm = FORM_ROUTES.some(r => matchPath(r.path, location.pathname))
  const [page, setPage] = useState<ReturnType<typeof useLocation> | null>(null)
  if (!onForm && page?.key !== location.key) setPage(location)
  const under = onForm && page ? page : null

  return (
    <Suspense fallback={<LoadingScreen booting />}>
      <WebToaster />
      <Routes location={under ?? location}>
        <Route path="/login" element={<Login />} />
        <Route path="/onboarding" element={<Onboarding />} />

        {/* Same guards as the mobile tree — sync and the onboarding redirect
            are shared, not reimplemented. */}
        <Route element={<SyncManager />}>
          <Route element={<OnboardingGuard />}>
            <Route element={<WebLayout />}>
              <Route path="/" element={<WebHome />} />

              {/* ── Money ── */}
              <Route path="/ask" element={<AskHere />} />
              <Route path="/transactions" element={<WebTransactions />} />
              <Route path="/transactions/deleted" element={<RecentlyDeleted />} />
              <Route
                path="/transactions/:id/edit"
                element={
                  <RouteDrawer label="Edit transaction" fallback="/transactions" under={<WebTransactions />}>
                    <EditTransaction />
                  </RouteDrawer>
                }
              />
              <Route
                path="/expense"
                element={
                  <RouteDrawer label="Add expense" fallback="/" under={<WebHome />}>
                    <AddExpense />
                  </RouteDrawer>
                }
              />
              <Route
                path="/inflow"
                element={
                  <RouteDrawer label="Add income" fallback="/" under={<WebHome />}>
                    <AddInflow />
                  </RouteDrawer>
                }
              />
              <Route
                path="/transfer"
                element={
                  <RouteDrawer label="Transfer" fallback="/" under={<WebHome />}>
                    <Transfer />
                  </RouteDrawer>
                }
              />

              <Route path="/accounts" element={<WebAccounts />} />
              <Route
                path="/accounts/new"
                element={
                  <RouteDrawer label="New account" fallback="/accounts" width={600} under={<WebAccounts />}>
                    <AccountNew />
                  </RouteDrawer>
                }
              />
              <Route path="/accounts/:id" element={<WebAccountDetail />} />
              <Route
                path="/accounts/:id/edit"
                element={
                  <RouteDrawer label="Edit account" under={<WebAccountDetail />}>
                    <AccountEdit />
                  </RouteDrawer>
                }
              />
              <Route
                path="/accounts/:id/statements"
                element={
                  <RouteDrawer label="Statement history" under={<WebAccountDetail />}>
                    <StatementHistory />
                  </RouteDrawer>
                }
              />

              <Route path="/insights" element={<WebInsights />} />
              <Route
                path="/insights/forecast/settings"
                element={
                  <RouteDrawer label="Forecast settings" fallback="/insights/forecast" under={<WebInsights />}>
                    <ForecastSettings />
                  </RouteDrawer>
                }
              />
              <Route
                path="/insights/trend/settings"
                element={
                  <RouteDrawer label="Trend settings" fallback="/insights/trend" under={<WebInsights />}>
                    <TrendSettings />
                  </RouteDrawer>
                }
              />
              {/* The phone's Insights pages, each a view of the desktop's one page. */}
              <Route path="/insights/trend" element={<WebInsights />} />
              <Route path="/insights/expenses" element={<WebInsights />} />
              <Route path="/insights/accounts" element={<WebInsights />} />
              <Route path="/insights/net-worth" element={<WebInsights />} />
              <Route path="/insights/forecast" element={<WebInsights />} />
              <Route path="/insights/spending" element={<WebInsights />} />

              {/* ── Plans ── */}
              <Route path="/budget" element={<WebBudget />} />
              <Route path="/categories/:name" element={<WebCategory />} />
              <Route path="/tags/:tag" element={<WebTag />} />
              <Route path="/goals" element={<WebGoals />} />
              <Route path="/wishlist" element={<WebWishlist />} />
              <Route
                path="/wishlist/:id"
                element={
                  <RouteDrawer label="Wish" fallback="/wishlist" under={<WebWishlist />}>
                    <WishForm />
                  </RouteDrawer>
                }
              />
              <Route path="/goals/:id" element={<WebGoal />} />
              <Route path="/recurring" element={<WebRecurring />} />
              <Route
                path="/recurring/new"
                element={
                  <RouteDrawer label="New recurring" fallback="/recurring" under={<WebRecurring />}>
                    <RecurringForm />
                  </RouteDrawer>
                }
              />
              <Route path="/recurring/:id" element={<WebRecurringItem />} />
              <Route
                path="/recurring/:id/edit"
                element={
                  <RouteDrawer label="Edit recurring" under={<WebRecurringItem />}>
                    <RecurringForm />
                  </RouteDrawer>
                }
              />
              <Route path="/debts" element={<WebDebts />} />
              <Route path="/debts/person/:key" element={<WebDebtPerson />} />
              <Route path="/notes" element={<WebNotes />}>
                <Route index element={<NotesIndex />} />
                <Route path="deleted" element={<NotesDeleted />} />
                <Route path=":id" element={<NoteEditor />} />
              </Route>

              {/* ── You ── */}
              <Route path="/notifications" element={<WebNotifications />} />
              <Route path="/achievements" element={<WebAchievements />} />
              <Route path="/badges" element={<Navigate to="/achievements?tab=badges" replace />} />
              <Route
                path="/recap"
                element={
                  <PhonePage width={1240} top>
                    <Recap />
                  </PhonePage>
                }
              />
              <Route
                path="/recap/:month"
                element={
                  <PhonePage width={1240} top>
                    <Recap />
                  </PhonePage>
                }
              />
              <Route
                path="/wrapped"
                element={
                  <PhonePage width={1240} top>
                    <YearWrapped />
                  </PhonePage>
                }
              />
              <Route
                path="/wrapped/:year"
                element={
                  <PhonePage width={1240} top>
                    <YearWrapped />
                  </PhonePage>
                }
              />
              <Route
                path="/import"
                element={
                  <Page>
                    <WebImport />
                  </Page>
                }
              />
              {/* The help centre (features/help/lib/help.ts): /help/<id> is an answer, the same
                  address the website gives it. */}
              <Route path="/help" element={<WebHelp />} />
              {/* The developer's design system; anyone else is sent back to Settings. */}
              <Route path="/design-system" element={<WebDesignSystem />} />
              <Route path="/design-system/:slug" element={<WebDesignSystem />} />
              <Route path="/help/topic/:topicId" element={<WebHelp />} />
              <Route path="/help/:articleId" element={<WebHelp />} />

              {/* A page of its own on the phone, a section of Settings here. */}
              <Route path="/tidy" element={<Navigate to="/settings/tidy" replace />} />
              <Route path="/settings" element={<WebSettings />}>
                <Route index element={<SettingsOverview />} />
                <Route path="profile" element={<SettingsProfile />} />
                <Route path="preferences" element={<SettingsPrefsDesk />} />
                <Route path="sync" element={<SettingsSync />} />
                <Route path="reports" element={<SettingsReports />} />
                <Route path="backup" element={<SettingsBackup />} />
                <Route path="changelog" element={<SettingsChangelog />} />
                <Route path="feedback" element={<SettingsFeedback />} />
                {/* The phone keeps the developer's rows on a page; here they are in the overview. */}
                <Route path="developer" element={<Navigate to="/settings" replace />} />
                {/* Part of Preferences on a computer. */}
                <Route path="app-lock" element={<Navigate to="/settings/preferences#app-lock" replace />} />
                <Route path="accent" element={<SettingsAccent />} />
                <Route path="categories" element={<SettingsCategories />} />
                <Route path="budgets" element={<SettingsBudgets />} />
                <Route path="rates" element={<SettingsRates />} />
                <Route path="templates" element={<SettingsTemplates />} />
                <Route path="tidy" element={<SettingsTidy inPane />} />
                <Route path="deleted" element={<RecentlyDeleted inPane />} />
                <Route path="privacy" element={<SettingsPolicy type="privacy" />} />
                <Route path="terms" element={<SettingsPolicy type="terms" />} />
                <Route path="*" element={<Navigate to="/settings" replace />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Route>
      </Routes>
      {/* The form itself, at the address actually open, over the page. */}
      {under && (
        <Routes location={location}>
          {FORM_ROUTES.map(r => (
            <Route
              key={r.path}
              path={r.path}
              element={
                // Keyed, so one form followed by another is a new panel and not the first one changing its width.
                <RouteDrawer key={r.path} label={r.label} width={r.width}>
                  {r.el}
                </RouteDrawer>
              }
            />
          ))}
        </Routes>
      )}
    </Suspense>
  )
}
