import { isEverydayAccount } from '@/features/accounts/lib/accountMeta'

import type { Account } from '@/types'

/**
 * Each parent account's balance with its children's added in, by name.
 * @param accounts Every account, or undefined while they load.
 */
export function combinedParentBalances(accounts: Account[] | undefined) {
  const allAccts = accounts || []
  const map: Record<string, number> = {}
  allAccts
    .filter(a => a.parentName)
    .forEach(child => {
      map[child.parentName!] = (map[child.parentName!] ?? 0) + (child.balance ?? 0)
    })
  // Add the parent's own balance to the children sum
  allAccts.forEach(a => {
    if (map[a.name] !== undefined) map[a.name] += a.balance ?? 0
  })
  return map
}

/**
 * The cards on Home's account rail, and how many more there are than it shows.
 * @param accounts Every account.
 * @param layout Which Home is asking.
 */
export function railAccounts(accounts: Account[], layout: 'phone' | 'desktop') {
  const allAccts = accounts
  const parentNames = new Set(allAccts.filter(a => a.parentName).map(a => a.parentName))
  // Show parent accounts (combined balance) + flat accounts; exclude child accounts.
  // Money you spend from only: investments and loans are not cards
  // (accounts/HoldingTile), and the wallet above already has their tiles.
  const cardAccts = allAccts
    .filter(a => (parentNames.has(a.name) || !a.parentName) && isEverydayAccount(a))
    .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999))
  /* The desktop's grid shows five, and its sixth place says how many
     more there are, opening Accounts: a grid of every card pushed
     Recent below the fold. The phone's rail scrolls to them all. */
  const shown = layout === 'desktop' && cardAccts.length > 5 ? cardAccts.slice(0, 5) : cardAccts
  const more = cardAccts.length - shown.length
  return { parentNames, shown, more }
}
