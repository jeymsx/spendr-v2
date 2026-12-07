/**
 * The help centre: every question about Spendr, and its answer.
 *
 * Two readers, one copy. The app draws it at /help (pages/help, and the
 * desktop's features/help/components/desktop/WebHelp), and the website publishes it at /help
 * (site/src/pages/help), importing this file at build time - so a question
 * answered here is answered the same way in both, and an answer corrected
 * once is corrected everywhere. Nothing here imports anything but its own
 * articles (./help/, one file per topic), which is what lets the site read it (the same rule as features/settings/lib/policy.ts and features/settings/lib/changelog.ts).
 *
 * ── How an answer is written ──
 *
 * For someone with the app open in their other hand. Plain, warm and specific:
 * what to press, in the words on the screen, and what happens after. Sentence
 * case, no em dashes (`npm run check` fails on them), the app's own names for
 * things (money in is Income on the buttons, so the steps say Income, never
 * the old name Inflow). A path through the app is written with › between the
 * names on screen: Settings › Budget limits. Where the phone and a computer
 * differ, say both.
 *
 * ── An article ──
 *
 *   id        stable, kebab-case: it is the address (/help/<id>) on both the
 *             app and the website, and links in from elsewhere use it
 *   topic     one of HELP_TOPICS
 *   title     the question as a person would ask it, or the thing it explains
 *   summary   one sentence: what the answer is, for search results and lists
 *   keywords  other words someone might search with - synonyms, the old name,
 *             the thing it is often confused with
 *   body      blocks, in order:
 *               { p }                  a paragraph
 *               { steps: [...] }       numbered steps, one action each
 *               { tip }                a side note in a box
 *               { shot, caption? }     a screenshot from the website's captures
 *                                      (HELP_SHOTS); `desktop` ones are wide
 *               { go, label }          a button that opens that place in the
 *                                      app (a route, e.g. '/settings/budgets');
 *                                      on the website it opens the app there
 *   related   ids of other articles worth reading next
 */

export type HelpBlock =
  | { p: string }
  | { steps: string[] }
  | { tip: string }
  | { shot: string; caption?: string }
  | { go: string; label: string }

export interface HelpArticle {
  id: string
  topic: string
  title: string
  summary: string
  keywords?: string[]
  body: HelpBlock[]
  related?: string[]
}

export interface HelpTopic {
  id: string
  title: string
  blurb: string
  icon: string
}

import { ACCOUNTS } from './help/accounts'
import { BILLS } from './help/bills'
import { BUDGETS } from './help/budgets'
import { INSIGHTS } from './help/insights'
import { LOGGING } from './help/logging'
import { PLANS } from './help/plans'
import { SETTINGS } from './help/settings'
import { START } from './help/start'
import { SYNC } from './help/sync'
import { TRANSACTIONS } from './help/transactions'

/**
 * The screenshots an article may show: the website's captures
 * (site/src/assets/screens), taken from the real app with the demo ledger.
 * Each has a light and a dark copy except the Wrapped slides, which are dark
 * only; `desktop` ones are of the computer layout.
 */
export const HELP_SHOTS = [
  'home',
  'transactions',
  'expense',
  'ql-expense-form',
  'ql-transfer-form',
  'accounts',
  'card',
  'budget',
  'recurring',
  'goals',
  'debts',
  'insights',
  'networth',
  'forecast',
  'achievements',
  'desktop',
  'desktop-insights',
  'wrapped-intro',
  'wrapped-summary',
  'wrapped-receipt',
  'wrapped-top',
  'wrapped-personality',
]

/** Shots with a dark copy only. */
export const DARK_ONLY_SHOTS = new Set(HELP_SHOTS.filter(s => s.startsWith('wrapped-')))

/** Shots of the computer layout, drawn wide rather than in a phone. */
export const WIDE_SHOTS = new Set(HELP_SHOTS.filter(s => s.startsWith('desktop')))

/**
 * The topics, in the order the help centre lists them. `icon` names a glyph
 * each reader maps to its own icon set (pages/help/HelpIcon on the app,
 * Tabler on the site).
 */
export const HELP_TOPICS: HelpTopic[] = [
  { id: 'start', title: 'Getting started', blurb: 'Set up Spendr and log your first money.', icon: 'rocket' },
  {
    id: 'logging',
    title: 'Adding money in and out',
    blurb: 'Expenses, income, transfers and the quick log.',
    icon: 'plus',
  },
  { id: 'transactions', title: 'Your transactions', blurb: 'Find, change, delete and bring back.', icon: 'list' },
  {
    id: 'accounts',
    title: 'Accounts and cards',
    blurb: 'Banks, e-wallets, credit cards, loans and investments.',
    icon: 'wallet',
  },
  {
    id: 'budgets',
    title: 'Budgets and categories',
    blurb: 'Limits, rollover and where your money goes.',
    icon: 'chart-pie',
  },
  {
    id: 'bills',
    title: 'Bills and recurring',
    blurb: 'Subscriptions, payday and anything that repeats.',
    icon: 'repeat',
  },
  {
    id: 'plans',
    title: 'Goals, wishlist and debts',
    blurb: 'Saving up, waiting before you buy, and who owes whom.',
    icon: 'target',
  },
  {
    id: 'insights',
    title: 'Insights and Wrapped',
    blurb: 'Trends, net worth, the forecast and your month in review.',
    icon: 'chart-line',
  },
  {
    id: 'sync',
    title: 'Sync, backup and devices',
    blurb: 'Your money on every device, and safe if one is lost.',
    icon: 'cloud',
  },
  {
    id: 'settings',
    title: 'Settings and security',
    blurb: 'App lock, reminders, currency and how Spendr looks.',
    icon: 'settings',
  },
]

export const HELP_ARTICLES: HelpArticle[] = [
  ...START,
  ...LOGGING,
  ...TRANSACTIONS,
  ...ACCOUNTS,
  ...BUDGETS,
  ...BILLS,
  ...PLANS,
  ...INSIGHTS,
  ...SYNC,
  ...SETTINGS,
]

/** Asked most: listed on the help centre's first page. */
export const HELP_POPULAR = [
  'add-expense',
  'quick-log',
  'add-account',
  'set-budget',
  'add-bill',
  'cloud-sync',
  'pay-credit-card',
  'recently-deleted',
]

/** A few to press without typing, under the search. */
export const HELP_QUICK = ['quick-log', 'safe-to-spend', 'hide-balances', 'wrapped']

export function helpArticle(id: string) {
  return HELP_ARTICLES.find(a => a.id === id) ?? null
}

export function helpTopic(id: string) {
  return HELP_TOPICS.find(t => t.id === id) ?? null
}

export function articlesIn(topicId: string) {
  return HELP_ARTICLES.filter(a => a.topic === topicId)
}
