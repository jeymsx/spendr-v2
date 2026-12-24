import { changeTags, fieldsFor } from '@/db/tags'
import { checkOverdraw, saveTemplate, updateTransaction } from '@/db/txHelpers'
import { markBought } from '@/db/wishes'
import {
  buildExpenseRows,
  hasSameDayDup,
  openReceivables,
  postExpenseRows,
  postSplitWithReceivables,
} from '@/features/logging/lib/expenseSave'
import { localDateStr } from '@/features/logging/lib/terms'
import { takeTags } from '@/features/tags/lib/tags'
import { homeAfterSave } from '@/shared/lib/navTrail'
import { cleanTags } from '@/shared/lib/tagWords'
import { dateInputToIso } from '@/shared/lib/txDate'

import type { SplitLeg } from '@/features/logging/components/AddExpenseCategory'
import type { PersonShare } from '@/features/logging/lib/expenseSave'
import type { useLeaveGuard } from '@/shared/hooks/useBackGuard'
import type { ToastValue } from '@/shared/providers/ToastContext'
import type { Account, Category, Template, Transaction } from '@/types'
import type { useNavigate } from 'react-router-dom'

export interface ExpenseSaveInput {
  isEdit: boolean
  editTx: Transaction | null
  amount: number
  description: string
  tags: string[]
  date: string
  category: Category | null
  account: Account | null
  splitLegs: SplitLeg[] | null
  /** What the amount was when it was split; null with no split. */
  dividedOf: number | null
  setDivideOpen: (v: boolean) => void
  people: PersonShare[] | null
  installMonths: number
  isInstallment: boolean
  editsPlanPayment: boolean
  futureOk: boolean
  skipConfirm: unknown
  wishSyncId: string | null
  showToast: ToastValue['showToast']
  leaveGuard: ReturnType<typeof useLeaveGuard>
  navigate: ReturnType<typeof useNavigate>
  back: () => void
  onSaved?: () => void
  setCatError: (v: boolean) => void
  setAcctError: (v: boolean) => void
  setOverdraw: (v: { accountName: string; balance: number; amount: number } | null) => void
  setDupWarning: (v: boolean) => void
  setShowConfirm: (v: boolean) => void
  setSaving: (v: boolean) => void
}

/** The expense form's way from Review to a saved row: checks, warnings, then the write. */
export function useExpenseSave({
  isEdit,
  editTx,
  amount,
  description,
  tags,
  date,
  category,
  account,
  splitLegs,
  dividedOf,
  setDivideOpen,
  people,
  installMonths,
  isInstallment,
  editsPlanPayment,
  futureOk,
  skipConfirm,
  wishSyncId,
  showToast,
  leaveGuard,
  navigate,
  back,
  onSaved,
  setCatError,
  setAcctError,
  setOverdraw,
  setDupWarning,
  setShowConfirm,
  setSaving,
}: ExpenseSaveInput) {
  async function onConfirmPress() {
    let err = false
    if (!category && !splitLegs) {
      setCatError(true)
      err = true
    }
    if (!account) {
      setAcctError(true)
      err = true
    }
    /* A date after today. The field's max stops the picker, not a date
       typed into it on a computer - and a future row moved the balance at
       once while the lists, which hide what has not happened yet, never
       showed it. A row being edited that was already ahead keeps its date.
       A new installment plan may start ahead - the picker says so, and this
       used to refuse it with "Pick today or an earlier date". */
    if (
      date > localDateStr(new Date()) &&
      !futureOk &&
      !(isEdit && String(editTx?.date ?? '').slice(0, 10) > localDateStr(new Date()))
    ) {
      showToast('Pick today or an earlier date', 'error')
      err = true
    }
    if (err) return

    /* The amount moved after the split was made, so the parts no longer add
       up to it - and the parts are what gets saved. Back to the split, where
       the first category takes up the difference, rather than a silent guess
       at who owes the rest. */
    if (dividedOf != null && Math.abs(dividedOf - amount) > 0.004) {
      showToast('The amount changed. Check the split again', 'error')
      setDivideOpen(true)
      return
    }

    /* What this will actually take out of the account.

       On an edit the old charge is already in the balance, so checking the
       full new amount would report an overdraw that has been paid for once
       already - "you cannot afford 500" on a 500 expense you made last week.
       Moving it to a DIFFERENT account is the exception: that one is charged
       the whole thing. */
    const draw = !isEdit ? amount : account!.name === editTx!.account ? amount - (editTx!.amount ?? 0) : amount

    // checkOverdraw exempts credit accounts, so installments — which only
    // exist on credit — pass straight through.
    const over = draw > 0 ? await checkOverdraw(account!.name, draw) : null
    if (over) {
      setOverdraw({ accountName: over.name, balance: over.balance ?? 0, amount: draw })
      return
    }
    return continueAfterBalanceCheck()
  }

  async function continueAfterBalanceCheck() {
    /* No duplicate check and no confirm sheet on an edit. The row it would
       flag as a duplicate is itself, and the sheet is a review of something
       about to be created - the form in front of you IS the review of a
       change to something that already exists. */
    if (isEdit) {
      handleSave(null)
      return
    }
    const isDup = await hasSameDayDup(date, amount, account!.name)
    if (isDup) {
      setDupWarning(true)
      return
    }
    if (skipConfirm) {
      handleSave(null)
      return
    }
    setShowConfirm(true)
  }

  async function handleSave(templateData: Template | null) {
    setSaving(true)
    // A # word still in the description is a tag, not part of the name.
    const said = takeTags(description)
    const note = said.text.trim()
    const wanted = cleanTags([...tags, ...said.tags])
    try {
      /* Editing changes THIS row and nothing else. It never adds one, which
         is why it returns before any of the machinery below: that code posts
         plans, legs and receivables, all of which are new rows.

         txId is left alone on purpose - a refund and a receivable both point
         at it. */
      if (isEdit) {
        await updateTransaction(editTx!, {
          amount,
          description: note,
          category: category!.name,
          account: account!.name,
          // A plan's payment keeps a date ahead; anything else is capped at now.
          // Never null here: the row has a date, and the field always holds one.
          date: dateInputToIso(date, editTx!.date, undefined, editsPlanPayment) as string,
        })
        // By themselves, since a tag on one month of a plan is on all of it.
        await changeTags([editTx!], { add: wanted, remove: (editTx!.tags ?? []).filter(t => !wanted.includes(t)) })
        showToast('Expense updated')
        leaveGuard.leave(() => {
          if (onSaved) onSaved()
          else back()
        })
        return
      }

      const now = new Date()
      const updISO = now.toISOString()
      const count = isInstallment ? installMonths : 1
      const tagged = await fieldsFor(wanted)

      const rows = buildExpenseRows({
        amount,
        note,
        categoryName: category!.name,
        accountName: account!.name,
        date,
        count,
        now,
        updISO,
        tagged,
      })

      /* One receivable per person, each pointing at this purchase so that
         settling it refunds the category rather than counting as income.

         `count === 1` is no longer where a division is dropped: the form does
         not let a plan and a division exist together (isDivided), so a plan
         never arrives here with people or legs. It stays as the guard that a
         receivable is never pinned to one month of a plan. */
      const shares = (count === 1 ? (people ?? []) : []).filter(p => p.name && p.amount > 0)

      /* A split is N rows and one balance move, so it does not go through the
         loop above - postSplitExpense owns both. */
      if (splitLegs && count === 1) {
        const firstTxId = await postSplitWithReceivables({
          accountName: account!.name,
          date: rows[0].date,
          note,
          splitLegs,
          shares,
          updISO,
          tagged,
        })
        if (templateData) await saveTemplate(templateData)
        if (wishSyncId)
          await markBought(wishSyncId, firstTxId).catch(e => console.warn('[AddExpense] wish not marked:', e))
        showToast(
          shares.length
            ? `Split ${splitLegs.length} ways · ${shares.length} owe you`
            : `Split across ${splitLegs.length} categories`,
        )
        leaveGuard.leave(() => {
          if (onSaved) onSaved()
          else homeAfterSave(navigate)
        })
        return
      }

      await postExpenseRows(rows, amount, count, account!.name)
      /* Outside the transaction above, and deliberately: it writes to a table
         that block does not name, and widening the scope to include `debts`
         would make the expense itself fail if a receivable did. The expense is
         the fact; the receivable is a note to chase someone. */
      await openReceivables(shares, note, updISO, rows[0].txId, category!.name)

      if (templateData) await saveTemplate(templateData)
      if (wishSyncId)
        await markBought(wishSyncId, rows[0].txId).catch(e => console.warn('[AddExpense] wish not marked:', e))
      showToast(
        shares.length
          ? `Expense saved · ${shares.length} owe you`
          : count > 1
            ? `${count} payments scheduled`
            : 'Expense saved',
      )
      // Home in place of the form: back from there is the page you added
      // from, not an empty form to fill in again.
      leaveGuard.leave(() => {
        if (onSaved) onSaved()
        else homeAfterSave(navigate)
      })
    } catch (e) {
      console.error('[AddExpense] save failed:', e)
      showToast('Could not save the expense. Try again.', 'error')
      setSaving(false)
    }
  }

  return { onConfirmPress, continueAfterBalanceCheck, handleSave }
}
