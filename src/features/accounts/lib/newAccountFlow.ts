import { GRADIENT_PRESETS } from '@/features/accounts/lib/accountBrands'
import { CARD_DESIGNS } from '@/features/accounts/lib/cardDesigns'
import { monthsToClear, solveMonthlyRate } from '@/features/accounts/lib/loans'
import { PH_ACCOUNTS, PH_HOLDINGS } from '@/features/accounts/lib/phAccounts'
import { getBaseCurrency } from '@/shared/lib/money/money'
import { parseMoney } from '@/shared/lib/money/moneyInput'
import { nameKey } from '@/shared/lib/nameKey'

import type { NewAccountDraft } from '@/features/accounts/components/NewCardStyleStep'
import type { PhAccountPreset } from '@/features/accounts/lib/phAccounts'

/* The pure half of the new-account flow (features/accounts/components/AccountNew.tsx):
   the institution filters, the draft it starts from, and a loan's terms. */

// The category glyph for each account type, so the Kind grid shows a shape
// rather than an emoji.
// Values are the real group strings from phAccounts, so renaming a group
// cannot silently stop the filter matching.
export const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'E-Wallets', label: 'Wallets' },
  { value: 'Traditional Banks', label: 'Banks' },
  { value: 'Digital Banks', label: 'Digital' },
  { value: 'Investments', label: 'Investments' },
  { value: 'Loans', label: 'Loans' },
]

/* Every tile the grid can offer. The investments and loans come last, and
   "All" leaves them out: most accounts added here are wallets and banks,
   and forty bank logos followed by a loan agreement reads as a mistake.
   Their own filters - and a search - find them. */
const ALL_PRESETS = [...PH_ACCOUNTS, ...PH_HOLDINGS]

/**
 * The institutions the grid shows for what has been typed and the filter picked.
 * @param query   what is in the search box
 * @param filter  a FILTERS value
 */
export function presetsMatching(query: string, filter: string) {
  // Search wins over the filter: typing means you already know what you
  // want, and hiding a match because a category pill happens to be selected
  // is the kind of thing that makes a search box feel broken.
  const q = query.trim().toLowerCase()
  if (q) return ALL_PRESETS.filter(a => a.name.toLowerCase().includes(q))
  if (filter === 'all') return PH_ACCOUNTS
  return ALL_PRESETS.filter(a => a.group === filter)
}

/** What the grid's own spelling of a bank is, for one that was typed in full. */
export const presetCalled = (query: string): PhAccountPreset | undefined =>
  ALL_PRESETS.find(p => nameKey(p.name) === nameKey(query))

/** The draft a new account starts from, before anything is picked or typed. */
export function initialDraft(): NewAccountDraft {
  return {
    name: '',
    bank: '',
    preset: '',
    type: 'cash',
    role: 'spending',
    // The first gradient, not the first solid. Two reasons, and the second is
    // the real one: a flat emerald is a duller card than the app can now make,
    // and PALETTE[0] sat tenth in the swatch row - so centring the selection
    // opened the row on the solids with every gradient scrolled off to the
    // left, hiding them behind a swipe nobody would know to make. A branded
    // account never sees this: pickPreset overwrites it with the
    // institution's own colour.
    color: GRADIENT_PRESETS[0].join(','),
    design: CARD_DESIGNS[0].key,
    customColor: false,
    presetColor: null,
    scheme: '',
    startingBal: '0',
    /* The ledger's currency, not the peso. This is the screen the dollar
       account is created on, and defaulting to what the rest of the ledger
       already uses is right for the four accounts out of five that share it
       without making the fifth impossible. */
    currency: getBaseCurrency(),
    creditLimit: '0',
    // What a card already owes when it is added; blank for a new one.
    owedNow: '',
    cutoffDay: '',
    dueDay: '',
    minPayment: '0',
    // An investment's kind and what went in; a loan's months left and rate.
    kind: 'fund',
    investedStart: '',
    loanMonths: '',
    interestRate: '',
  }
}

/**
 * A loan's monthly rate and the payments left on it.
 * @param draft   the draft as typed
 * @param isLoan  whether the draft is a loan; anything else has neither
 */
export function loanTerms(draft: NewAccountDraft, isLoan: boolean) {
  /* A loan's monthly rate: typed, or worked out from the months left - the
     way a lender quotes it. See features/accounts/lib/loans.ts. */
  const loanOwed = isLoan ? parseMoney(draft.startingBal) || 0 : 0
  const loanPayment = isLoan ? parseMoney(draft.minPayment) || 0 : 0
  const loanRate = (() => {
    if (!isLoan) return ''
    if (String(draft.interestRate).trim()) return draft.interestRate
    const n = parseInt(draft.loanMonths)
    if (!(n > 0) || !(loanPayment > 0) || !(loanOwed > 0)) return ''
    const r = solveMonthlyRate(loanOwed, loanPayment, n)
    return r > 0 ? String(Math.round(r * 100 * 10000) / 10000) : ''
  })()
  const loanMonthsLeft =
    isLoan && loanPayment > 0 && loanOwed > 0
      ? monthsToClear(loanOwed, loanPayment, (parseFloat(loanRate) || 0) / 100)
      : null
  return { loanRate, loanMonthsLeft }
}
