/**
 * Which bank an account is at, apart from what it is called.
 *
 * The name was both: the logo and the colours were read off it, and a name can
 * only be used once, so a second account at the same bank could not be added.
 * `Account.bank` says it on its own (045), any number of accounts can have the
 * same one, and the name is left to be the name.
 *
 * An account from before that says nothing, and its bank is read off its name
 * as it always was - so nothing had to be filled in for the ones there already
 * are. The name is still the only thing a transaction, a bill, a goal or a
 * sub-account finds an account by.
 */

import { nameKey } from '@/shared/lib/nameKey'

import { accountBrand } from './accountBrands'
import { PH_ACCOUNTS, PH_RETIRED_ACCOUNTS, saysBank } from './phAccounts'

import type { PhAccountPreset } from './phAccounts'
import type { Account } from '@/types'

/** The longest a bank's name can be, the same as an account's. */
export const BANK_MAX = 40

/** The fields these questions read; a whole Account fits. */
export type BankLike = Partial<Pick<Account, 'name' | 'type' | 'bank'>>

/** Every bank and wallet the app knows by name, once each. */
export const BANKS: PhAccountPreset[] = PH_ACCOUNTS.filter(p => !p.bank)

const KNOWN = [...BANKS, ...PH_RETIRED_ACCOUNTS].map(p => p.name)

/** What to call the looks accountBrands has written out by hand, by its keys. */
const LOOKS: Partial<Record<string, string>> = {
  'maya-savings': 'Maya Savings',
  'maya-credit': 'Maya Credit',
  gcash: 'GCash',
  gotyme: 'GoTyme',
  maribank: 'MariBank',
  metrobank: 'Metrobank',
  spaylater: 'SPayLater',
  bpi: 'BPI',
  maya: 'Maya',
}

/** The bank a tile in the grid stands for; '' for one that is no bank's ("Home Loan"). */
export function presetBank(preset: PhAccountPreset): string {
  if (preset.bank !== undefined) return preset.bank
  return PH_ACCOUNTS.includes(preset) ? preset.name : ''
}

/** The known bank whose name is in these words, the longest one when there are two. */
export function knownBankIn(words: string | null | undefined): string | null {
  let best: string | null = null
  for (const bank of KNOWN) {
    if (saysBank(words, bank) && bank.length > (best?.length ?? 0)) best = bank
  }
  return best
}

/**
 * The bank an account is at: what it says, or what its name says for one that
 * does not say. '' when neither does.
 *
 * Some products have colours of their own that the bank's name alone does not
 * bring back - Maya's credit card is black, not green - and then the product is
 * the answer: a rename must not change what the card looks like.
 */
export function bankOf(account: BankLike | null | undefined): string {
  const said = account?.bank?.trim()
  if (said) return said
  const name = account?.name?.trim() ?? ''
  if (!name) return ''
  const look = accountBrand({ name, type: account?.type }).key
  const known = knownBankIn(name)
  if (known && accountBrand({ bank: known, type: account?.type }).key === look) return known
  return LOOKS[look] ?? known ?? ''
}

/** What two accounts at one bank have in common, however each of them says it. */
const bankKey = (a: BankLike) => {
  const words = a.bank?.trim() || a.name
  return nameKey(knownBankIn(words) ?? words)
}

/**
 * The bank to print beside an account's name, or null when there is none to
 * add: it has not said one, or the name already does ("BPI Payroll").
 */
export function bankBeside(account: BankLike | null | undefined): string | null {
  const bank = account?.bank?.trim()
  return bank && !saysBank(account?.name, bank) ? bank : null
}

/**
 * An account as it is read on a card or in a list: "Travel Fund · GoTyme".
 *
 * For the eye only. What is stored, and what anything is matched by, is the
 * name on its own.
 */
export function accountLabel(account: BankLike | null | undefined): string {
  const bank = bankBeside(account)
  const name = account?.name ?? ''
  return bank && name ? `${name} · ${bank}` : name
}

/** Whether an account is shown inside another: it names a parent, and the parent is there. */
export const isGrouped = (account: Account, all: Account[]) =>
  !!account.parentName && all.some(a => a.name === account.parentName)

/** Money you spend and save can be grouped; a card, a loan or an investment has its own section. */
export const canBeGrouped = (type: string | null | undefined) => !['credit', 'loan', 'investment'].includes(type ?? '')

/**
 * The account a new one at this bank could go under, or null.
 *
 * Groups are one deep, so an account already inside another offers the one it
 * is inside. Of several, the one that already has accounts under it, then the
 * one called what the bank is, then the first in the order you gave them.
 */
export function parentAtBank(accounts: Account[], bank: string, type: string): Account | null {
  if (!bank.trim() || !canBeGrouped(type)) return null
  const key = bankKey({ bank })
  const byName = new Map(accounts.map(a => [a.name, a]))
  const parents = new Set(accounts.map(a => a.parentName).filter(Boolean))
  const found = new Set<Account>()
  for (const a of accounts) {
    if (!canBeGrouped(a.type) || bankKey(a) !== key) continue
    const top = a.parentName ? byName.get(a.parentName) : a
    if (top && !top.parentName && canBeGrouped(top.type)) found.add(top)
  }
  const rank = (a: Account) => (parents.has(a.name) ? 0 : nameKey(a.name) === nameKey(bank) ? 1 : 2)
  return [...found].sort((a, b) => rank(a) - rank(b) || (a.sort_order ?? 9999) - (b.sort_order ?? 9999))[0] ?? null
}

/**
 * The bank to save with an edited account; undefined to leave it as it is.
 *
 * An account whose bank was only ever in its name keeps its logo when the name
 * stops saying it: rename "GoTyme" to "Bills" and it is still at GoTyme. Until
 * then there is nothing to write down.
 *
 * @param before  the account as it was, or nothing for a new one
 * @param name    what it is called now
 * @param bank    what the form's Bank field holds
 */
export function bankToSave(
  before: BankLike | null | undefined,
  name: string,
  type: string,
  bank: string,
): string | null | undefined {
  const typed = bank.trim()
  if (before?.bank?.trim() || !typed) return (before?.bank ?? '') === typed ? undefined : typed || null
  return bankOf({ name, type }) === typed ? undefined : typed
}
