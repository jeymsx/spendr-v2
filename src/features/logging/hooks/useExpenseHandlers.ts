import { numToMoneyStr } from '@/shared/lib/money/moneyInput'

import type { SplitLeg } from '@/features/logging/components/AddExpenseCategory'
import type { SplitValue } from '@/features/logging/components/PeopleSplit'
import type { PersonShare } from '@/features/logging/lib/expenseSave'
import type { Account, Category, Template } from '@/types'

/** What the expense form does when an account, a template or a division is picked. */
export function useExpenseHandlers({
  categories,
  accounts,
  splitLegs,
  amount,
  setAccount,
  setAcctError,
  setInstallMonths,
  setCustomTerm,
  setCatChosen,
  setSplitLegs,
  setDividedOf,
  setPeople,
  setPeopleSplit,
  setAmountStr,
  setDescription,
  setCategory,
  setCatError,
  setDivideOpen,
}: {
  categories: Category[] | undefined
  accounts: Account[] | undefined
  splitLegs: SplitLeg[] | null
  amount: number
  setAccount: (v: Account | null) => void
  setAcctError: (v: boolean) => void
  setInstallMonths: (v: number) => void
  setCustomTerm: (v: boolean) => void
  setCatChosen: (v: boolean) => void
  setSplitLegs: (v: SplitLeg[] | null) => void
  setDividedOf: (v: number | null) => void
  setPeople: (v: PersonShare[] | null) => void
  setPeopleSplit: (v: SplitValue | null) => void
  setAmountStr: (v: string) => void
  setDescription: (v: string) => void
  setCategory: (v: Category | null) => void
  setCatError: (v: boolean) => void
  setDivideOpen: (v: boolean) => void
}) {
  /* Picking a non-credit account cancels any term already chosen.

     Done in the one handler every account change goes through, rather than
     in an effect watching `isCredit`. The effect cleared the term a render
     LATE, so for one pass the form still held a payment plan for an account
     that cannot carry one - and because it had to list `installMonths` as a
     dependency it also re-ran on every term the user picked, only to decide
     it had nothing to do. */
  function chooseAccount(acct: Account | null) {
    setAccount(acct)
    setAcctError(false)
    if (acct?.type !== 'credit') {
      setInstallMonths(0)
      setCustomTerm(false)
    }
  }

  /* Takes the division off, so a term can be picked. The category stays as
     the first leg left it - the same pick a non-split save would file under -
     and counts as chosen, so a description's guess does not quietly replace
     what the split screen put there. */
  function clearDivision() {
    if (splitLegs?.length) setCatChosen(true)
    setSplitLegs(null)
    setDividedOf(null)
    setPeople(null)
    setPeopleSplit(null)
  }

  function applyTemplate(tpl: Template) {
    if (tpl.amount) setAmountStr(numToMoneyStr(tpl.amount))
    if (tpl.description) setDescription(tpl.description)
    const cat = (categories ?? []).find(c => c.name === tpl.category)
    const acct = (accounts ?? []).find(a => a.name === tpl.account)
    if (cat) {
      setCategory(cat)
      setCatChosen(true)
      setCatError(false)
    }
    if (acct) chooseAccount(acct)
  }

  function applyDivision({
    legs,
    people: shares,
    split,
  }: {
    legs: SplitLeg[] | null
    people: PersonShare[] | null
    split: SplitValue | null
  }) {
    setSplitLegs(legs)
    setDividedOf(legs?.length || shares?.length ? amount : null)
    setPeople(shares)
    setPeopleSplit(split)
    /* A division and a term are exclusive. The door to this screen is
       hidden once a term is picked, so the one term that can still be
       here is a custom one with nothing typed in yet: let it go, so
       the form is not left holding a plan next to a split. */
    if (legs?.length || shares?.length) {
      setInstallMonths(0)
      setCustomTerm(false)
    }
    /* A split supplies its own categories; the rail's single pick no
       longer means anything, but the first leg is still what a
       non-split save would file under. */
    if (legs?.length) {
      const first = (categories ?? []).find(c => c.name === legs[0].category)
      if (first) setCategory(first)
    }
    setDivideOpen(false)
  }

  return { chooseAccount, clearDivision, applyTemplate, applyDivision }
}
