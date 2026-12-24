import { useEffect, useLayoutEffect } from 'react'
import { matchPath, useLocation } from 'react-router-dom'

/**
 * The browser tab's title, per page: "Budget · Spendr" rather than "Spendr"
 * on every tab, so tabs, history and bookmarks say where they go.
 *
 * Two layers. Every address has a name here (`titleFor`), set as the page
 * opens (PageTitle, in Shell, for both the phone and the desktop). A page
 * about one thing - an account, a goal, a bill - then names it with
 * `usePageTitle`, which runs after and so wins: "BPI · Spendr".
 *
 * First match wins, so the longer paths come before the shorter.
 */
const NAMES: Array<[string, string]> = [
  ['/', 'Home'],
  ['/login', 'Sign in'],
  ['/onboarding', 'Welcome'],
  ['/transactions/deleted', 'Recently deleted'],
  ['/transactions/:id/edit', 'Edit transaction'],
  ['/transactions', 'Transactions'],
  ['/expense', 'Add expense'],
  ['/inflow', 'Add income'],
  ['/transfer', 'Transfer'],
  ['/accounts/new', 'New account'],
  ['/accounts/:id/edit', 'Edit account'],
  ['/accounts/:id/statements', 'Statement history'],
  ['/accounts/:id', 'Account'],
  ['/accounts', 'Accounts'],
  ['/insights/forecast/settings', 'Forecast settings'],
  ['/insights/trend/settings', 'Trend settings'],
  ['/insights/spending', 'Spending'],
  ['/insights/expenses', 'Expenses'],
  ['/insights/accounts', 'By account'],
  ['/insights/trend', 'Trend'],
  ['/insights/net-worth', 'Net worth'],
  ['/insights/forecast', 'Forecast'],
  ['/insights', 'Insights'],
  ['/budget', 'Budget'],
  ['/goals/:id', 'Goal'],
  ['/goals', 'Goals'],
  ['/wishlist/new', 'New wish'],
  ['/wishlist/:id', 'Wish'],
  ['/wishlist', 'Wishlist'],
  ['/recurring/new', 'New recurring'],
  ['/recurring/:id/edit', 'Edit recurring'],
  ['/recurring/:id', 'Recurring'],
  ['/recurring', 'Recurring'],
  ['/debts/person/:key', 'Debts'],
  ['/debts', 'Debts'],
  ['/notes/*', 'Notes'],
  ['/notes', 'Notes'],
  ['/achievements', 'Achievements'],
  ['/badges', 'Achievements'],
  ['/notifications', 'Notifications'],
  ['/recap/*', 'Wrapped'],
  ['/recap', 'Wrapped'],
  ['/import', 'Import'],
  ['/help/*', 'Help'],
  ['/help', 'Help'],
  ['/settings/profile', 'Profile'],
  ['/settings/preferences', 'Preferences'],
  ['/settings/sync', 'Cloud sync'],
  ['/settings/reports', 'Reports and exports'],
  ['/settings/backup', 'Backup and restore'],
  ['/settings/changelog', 'What’s new'],
  ['/settings/developer', 'Developer'],
  ['/settings/app-lock', 'App lock'],
  ['/settings/accent', 'Accent colour'],
  ['/settings/categories', 'Categories'],
  ['/settings/budgets', 'Budget limits'],
  ['/settings/rates', 'Exchange rates'],
  ['/settings/templates', 'Quick templates'],
  ['/settings/tidy', 'Tidy entries'],
  ['/tidy', 'Tidy entries'],
  ['/settings/deleted', 'Recently deleted'],
  ['/settings/privacy', 'Privacy policy'],
  ['/settings/terms', 'Terms of use'],
  ['/settings/*', 'Settings'],
  ['/settings', 'Settings'],
]

/** The name of the page at `pathname`, or null. */
export function titleFor(pathname: string) {
  const cat = matchPath('/categories/:name', pathname)
  if (cat) return safeDecode(cat.params.name ?? '') || 'Category'
  return NAMES.find(([p]) => matchPath(p, pathname))?.[1] ?? null
}

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** The title the page asked for, kept while the App lock shows plain "Spendr" instead. */
let wanted = 'Spendr'

/** Whether the App lock is up (features/lock/components/LockGate.tsx sets the class). */
const lockedNow = () => typeof document !== 'undefined' && document.documentElement.classList.contains('app-locked')

/**
 * "Budget · Spendr", or "Spendr" with no name. While the App lock is up, only
 * "Spendr": a desktop tab reading "BPI · Spendr" over a locked app says whose
 * account is open behind it.
 */
export function setPageTitle(name: string | null | undefined) {
  if (typeof document === 'undefined') return
  wanted = name ? `${name} · Spendr` : 'Spendr'
  document.title = lockedNow() ? 'Spendr' : wanted
}

/** The lock went up or came down: the tab says only "Spendr", or what the page asked for. */
export function showPageTitle(locked: boolean) {
  if (typeof document === 'undefined') return
  document.title = locked ? 'Spendr' : wanted
}

/** Keeps the tab's title in step with the address. Rendered once, in Shell. */
export function PageTitle(): null {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    setPageTitle(titleFor(pathname))
  }, [pathname])
  return null
}

/**
 * A page about one thing names it in the tab, once its name is known - an
 * account's, a goal's. Nothing while it is still loading: the address's own
 * name stays until then.
 */
export function usePageTitle(name: string | null | undefined) {
  useEffect(() => {
    if (name) setPageTitle(name)
  }, [name])
}
