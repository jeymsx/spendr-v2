/**
 * Every screen of Spendr, by name: what the design system's Screens page
 * shows, and what dev/qa/gallery.mjs opens to take its pictures.
 *
 * One list for both, so a picture can never be of something the page does not
 * name. screens.test.ts holds it to the app's own routes: a page added to
 * App.tsx or WebApp.tsx without a line here fails the tests, and so does a
 * line with no picture.
 *
 * In a path, `{bill:Spotify}` is that row's id in the sample data. `press`
 * is what is pressed once the page is up, by its words or its label, to open
 * a sheet or a menu worth showing.
 */

export type ScreenOn = 'phone' | 'web'

export interface Screen {
  slug: string
  title: string
  path: string
  /** Only one of the two layouts has it, or draws it in a way worth a picture. */
  only?: ScreenOn
  press?: string[]
  /** Pictured further down the page, by this many pixels. */
  scroll?: number
}
export interface ScreenGroup {
  label: string
  screens: Screen[]
}

/** The looks a screen is pictured in: the theme and the style, as Settings names them. */
export const LOOKS = [
  { key: 'light', label: 'Light', theme: 'light', style: 'vivid' },
  { key: 'dark', label: 'Dark', theme: 'dark', style: 'vivid' },
  { key: 'lights-out', label: 'Lights out', theme: 'dark', style: 'flat' },
] as const
export type LookKey = (typeof LOOKS)[number]['key']

export const SCREEN_GROUPS: ScreenGroup[] = [
  {
    label: 'Every day',
    screens: [
      { slug: 'home', title: 'Home', path: '/' },
      { slug: 'ask', title: 'Ask Spendr', path: '/ask' },
      { slug: 'add-menu', title: 'Add', path: '/', only: 'phone', press: ['Add transaction'] },
      { slug: 'expense', title: 'New expense', path: '/expense' },
      { slug: 'income', title: 'New income', path: '/inflow' },
      { slug: 'transfer', title: 'New transfer', path: '/transfer' },
      { slug: 'transactions', title: 'Transactions', path: '/transactions' },
      {
        slug: 'transactions-calendar',
        title: 'Transactions, by day',
        path: '/transactions',
        only: 'phone',
        press: ['Switch to calendar view'],
      },
      { slug: 'filters', title: 'Filters', path: '/transactions', press: ['Filter'], only: 'phone' },
      { slug: 'transaction-edit', title: 'Edit a transaction', path: '/transactions/{tx}/edit' },
      { slug: 'transactions-deleted', title: 'Recently deleted', path: '/transactions/deleted' },
      { slug: 'notifications', title: 'Notifications', path: '/notifications' },
    ],
  },
  {
    label: 'Accounts',
    screens: [
      { slug: 'accounts', title: 'Accounts', path: '/accounts' },
      { slug: 'account', title: 'An account', path: '/accounts/{account:GCash}' },
      { slug: 'credit-card', title: 'A credit card', path: '/accounts/{account:BPI Credit}' },
      { slug: 'investment', title: 'An investment', path: '/accounts/{account:Pag-IBIG MP2}' },
      { slug: 'statements', title: 'Statements', path: '/accounts/{account:BPI Credit}/statements' },
      { slug: 'account-new', title: 'New account', path: '/accounts/new' },
      { slug: 'account-edit', title: 'Edit an account', path: '/accounts/{account:BPI Credit}/edit' },
    ],
  },
  {
    label: 'Plans',
    screens: [
      { slug: 'recurring', title: 'Recurring', path: '/recurring' },
      { slug: 'recurring-add', title: 'What to add', path: '/recurring', press: ['New recurring'] },
      { slug: 'bill', title: 'A bill', path: '/recurring/{bill:Spotify}' },
      { slug: 'recurring-new', title: 'New bill', path: '/recurring/new' },
      { slug: 'recurring-edit', title: 'Edit a bill', path: '/recurring/{bill:Spotify}/edit' },
      { slug: 'budget', title: 'Budget', path: '/budget' },
      { slug: 'category', title: 'A category', path: '/categories/Food' },
      { slug: 'tag', title: 'A trip', path: '/tags/baguio' },
      { slug: 'goals', title: 'Goals', path: '/goals' },
      { slug: 'goal', title: 'A goal', path: '/goals/{goal}' },
      { slug: 'debts', title: 'Debts', path: '/debts' },
      { slug: 'person', title: 'A person', path: '/debts/person/ben' },
      { slug: 'wishlist', title: 'Wishlist', path: '/wishlist' },
      { slug: 'wish', title: 'A wish', path: '/wishlist/{wish}' },
      { slug: 'achievements', title: 'Achievements', path: '/achievements' },
      { slug: 'milestones', title: 'Milestones', path: '/achievements?tab=milestones' },
      { slug: 'badges', title: 'Badges', path: '/achievements?tab=badges' },
    ],
  },
  {
    label: 'Insights',
    screens: [
      { slug: 'insights', title: 'Insights', path: '/insights' },
      { slug: 'trend', title: 'Trend', path: '/insights/trend' },
      { slug: 'trend-settings', title: 'Trend settings', path: '/insights/trend/settings' },
      { slug: 'insights-expenses', title: 'Where it went', path: '/insights/expenses', only: 'phone' },
      { slug: 'insights-spending', title: 'Spending', path: '/insights/spending', only: 'web' },
      { slug: 'insights-accounts', title: 'By account', path: '/insights/accounts', only: 'phone' },
      { slug: 'net-worth', title: 'Net worth', path: '/insights/net-worth' },
      { slug: 'forecast', title: 'Forecast', path: '/insights/forecast' },
      { slug: 'forecast-settings', title: 'Forecast settings', path: '/insights/forecast/settings' },
      { slug: 'recap', title: 'Monthly Wrapped', path: '/recap' },
      { slug: 'wrapped', title: 'Yearly Wrapped', path: '/wrapped/2026?preview' },
    ],
  },
  {
    label: 'Notes',
    screens: [
      { slug: 'notes', title: 'Notes', path: '/notes' },
      { slug: 'note', title: 'A note', path: '/notes/{note}' },
      { slug: 'note-menu', title: 'Note options', path: '/notes/{note}', press: ['Note options'], only: 'phone' },
      { slug: 'notes-deleted', title: 'Deleted notes', path: '/notes/deleted' },
    ],
  },
  {
    label: 'Settings and help',
    screens: [
      { slug: 'settings', title: 'Settings', path: '/settings' },
      { slug: 'preferences', title: 'Preferences', path: '/settings/preferences' },
      { slug: 'accent', title: 'Accent colour', path: '/settings/accent' },
      { slug: 'profile', title: 'Profile', path: '/settings/profile' },
      { slug: 'categories', title: 'Categories', path: '/settings/categories' },
      { slug: 'budgets', title: 'Budget limits', path: '/settings/budgets' },
      { slug: 'templates', title: 'Quick templates', path: '/settings/templates' },
      { slug: 'rates', title: 'Exchange rates', path: '/settings/rates' },
      { slug: 'app-lock', title: 'App lock', path: '/settings/app-lock', only: 'phone' },
      { slug: 'sync', title: 'Cloud sync', path: '/settings/sync' },
      { slug: 'reports', title: 'Reports and exports', path: '/settings/reports' },
      { slug: 'backup', title: 'Backup and restore', path: '/settings/backup' },
      { slug: 'tidy', title: 'Tidy entries', path: '/tidy' },
      { slug: 'import', title: 'Import', path: '/import' },
      { slug: 'changelog', title: 'What’s new', path: '/settings/changelog' },
      { slug: 'help', title: 'Help', path: '/help' },
      { slug: 'help-topic', title: 'A help topic', path: '/help/topic/bills' },
      { slug: 'help-article', title: 'A help answer', path: '/help/bills-calendar' },
      { slug: 'privacy', title: 'Privacy', path: '/settings/privacy', only: 'web' },
      { slug: 'login', title: 'Sign in', path: '/login' },
    ],
  },
]

export const SCREENS = SCREEN_GROUPS.flatMap(g => g.screens)

/** Pages for whoever builds Spendr, and addresses that only pass you on: no picture. */
export const NOT_PICTURED = [
  '/badges',
  // Only a device with no data gets as far as this one.
  '/onboarding',
  '/settings/developer',
  // The same page at another address: a month's, this year's, the other policy, the deleted and Tidy entries in Settings.
  '/recap/:month',
  '/wrapped',
  '/settings/terms',
  '/settings/deleted',
  '/settings/tidy',
  '/settings/feedback',
  '/design-system',
  '/design-system/:slug',
  '*',
]

export const screenOn = (s: Screen, on: ScreenOn) => !s.only || s.only === on

/** The picture's name, the same in the script and on the page. */
export const shotName = (s: Screen, on: ScreenOn, look: LookKey) => `${on}-${s.slug}-${look}`
