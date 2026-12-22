import { useMemo, useState } from 'react'

import { localDateStr } from '@/features/logging/lib/terms'
import { fmt } from '@/shared/lib/money/money'

import type { SplitLeg } from '@/features/logging/components/AddExpenseCategory'
import type { SplitValue } from '@/features/logging/components/PeopleSplit'
import type { PersonShare } from '@/features/logging/lib/expenseSave'
import type { Account, Category } from '@/types'

/** The expense form's fields and which of its sheets are open. */
export function useExpenseFormState() {
  const [amountStr, setAmountStr] = useState('0')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(() => localDateStr(new Date()))
  const [category, setCategory] = useState<Category | null>(null)
  const [account, setAccount] = useState<Account | null>(null)
  const [catError, setCatError] = useState(false)
  const [acctError, setAcctError] = useState(false)
  const [showAcctSheet, setShowAcctSheet] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dupWarning, setDupWarning] = useState(false)
  const [installMonths, setInstallMonths] = useState(0) // 0 = not an installment
  const [overdraw, setOverdraw] = useState<{ accountName: string; balance: number; amount: number } | null>(null)
  const [customTerm, setCustomTerm] = useState(false)
  const [divideOpen, setDivideOpen] = useState(false)
  const [splitLegs, setSplitLegs] = useState<SplitLeg[] | null>(null)
  // The amount the split was made of, to notice the amount moving after it.
  const [dividedOf, setDividedOf] = useState<number | null>(null)
  /** [{ name, amount }] owed back to you on this expense. */
  const [people, setPeople] = useState<PersonShare[] | null>(null)
  /** The division as it was ENTERED, so reopening the screen restores it. */
  const [peopleSplit, setPeopleSplit] = useState<SplitValue | null>(null)

  /* What the one row says once something has been divided. */
  const divideSummary = useMemo(() => {
    const parts = []
    if (splitLegs?.length) parts.push(`Split ${splitLegs.length} ways`)
    if (people?.length)
      parts.push(
        `${people.length} owe you ${fmt(
          people.reduce((s, p) => s + p.amount, 0),
          account?.currency,
        )}`,
      )
    return parts.length ? parts.join(' · ') : null
  }, [splitLegs, people, account?.currency])

  return {
    amountStr,
    setAmountStr,
    description,
    setDescription,
    date,
    setDate,
    category,
    setCategory,
    account,
    setAccount,
    catError,
    setCatError,
    acctError,
    setAcctError,
    showAcctSheet,
    setShowAcctSheet,
    showConfirm,
    setShowConfirm,
    showTemplates,
    setShowTemplates,
    saving,
    setSaving,
    dupWarning,
    setDupWarning,
    installMonths,
    setInstallMonths,
    overdraw,
    setOverdraw,
    customTerm,
    setCustomTerm,
    divideOpen,
    setDivideOpen,
    splitLegs,
    setSplitLegs,
    dividedOf,
    setDividedOf,
    people,
    setPeople,
    peopleSplit,
    setPeopleSplit,
    divideSummary,
  }
}
