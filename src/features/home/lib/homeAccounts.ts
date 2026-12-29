import { isGrouped } from '@/features/accounts/lib/accountBank'
import { isEverydayAccount } from '@/features/accounts/lib/accountMeta'
import { convert } from '@/shared/lib/money/fx'

import type { Account } from '@/types'

/**
 * Each parent account's balance with its children's added in, by name, in the
 * parent's own currency: dollars kept under a peso account were added as that
 * many pesos. One with no rate to convert it by is left out, as net worth does.
 * @param accounts Every account, or undefined while they load.
 * @param base The ledger's currency, which an account that names none is in.
 * @param rates Today's rates.
 */
export function combinedParentBalances(
  accounts: Account[] | undefined,
  base: string,
  rates: Parameters<typeof convert>[3],
) {
  const allAccts = accounts || []
  const curOf = new Map(allAccts.map(a => [a.name, a.currency || base]))
  const map: Record<string, number> = {}
  allAccts
    .filter(a => a.parentName)
    .forEach(child => {
      const parent = child.parentName!
      const own = child.currency || base
      map[parent] = (map[parent] ?? 0) + (convert(child.balance ?? 0, own, curOf.get(parent) ?? own, rates) ?? 0)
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
    .filter(a => (parentNames.has(a.name) || !isGrouped(a, allAccts)) && isEverydayAccount(a))
    .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999))
  /* The desktop's grid shows five, and its sixth place says how many
     more there are, opening Accounts: a grid of every card pushed
     Recent below the fold. The phone's rail scrolls to them all. */
  const shown = layout === 'desktop' && cardAccts.length > 5 ? cardAccts.slice(0, 5) : cardAccts
  const more = cardAccts.length - shown.length
  return { parentNames, shown, more }
}
