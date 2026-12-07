import { useState, useRef, useEffect, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import db, { UNSYNCED } from '@/db/db'
import { postSplitExpense, applyBalanceEffect, checkOverdraw, saveTemplate, updateTransaction } from '@/db/txHelpers'
import { markBought } from '@/db/wishes'
import AccountPickerSheet from '@/features/accounts/components/AccountPickerSheet'
import AccountSelectRow from '@/features/accounts/components/AccountSelectRow'
import { useCreditAvailMap } from '@/features/accounts/hooks/useCreditAvailMap'
import { isEverydayAccount } from '@/features/accounts/lib/accountMeta'
import { statementFor } from '@/features/accounts/lib/creditBills'
import { useCategoryGuess } from '@/features/logging/hooks/useCategoryGuess'
import { useQuickPrefill } from '@/features/logging/hooks/useQuickPrefill'
import { INSTALLMENT_TERMS, fmtShortDate, fmtDateLabel, localDateStr } from '@/features/logging/lib/terms'
import { advanceNextDate, dueDayOf, monthsAfter, parseDateLocal } from '@/features/recurring/lib/recurring'
import { isInstallmentRow } from '@/features/transactions/lib/installments'
import ConversionChip from '@/shared/components/ConversionChip'
import DiscardSheet from '@/shared/components/DiscardSheet'
import { IconCalendar, IconChevronLeft, IconTemplate} from '@/shared/components/Icons'
import { useBack } from '@/shared/hooks/useBack'
import { useLeaveGuard } from '@/shared/hooks/useBackGuard'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { fmt, baseDecimals, zeroAmount } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler, numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { homeAfterSave } from '@/shared/lib/navTrail'
import { isoToDateInput, dateInputToIso } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import AmountInput from '@/shared/ui/AmountInput'
import Button from '@/shared/ui/Button'
import DateInput from '@/shared/ui/DateInput'
import { fieldFrame } from '@/shared/ui/Field'
import IconButton from '@/shared/ui/IconButton'
import PinnedTop from '@/shared/ui/PinnedTop'
import SectionLabel from '@/shared/ui/SectionLabel'

import AddExpenseCategory from './AddExpenseCategory'
import AddExpenseInstallment from './AddExpenseInstallment'
import DivideScreen from './DivideScreen'
import DupWarningSheet from './DupWarningSheet'
import OverdrawWarningSheet from './OverdrawWarningSheet'
import TemplatePickerSheet from './TemplatePickerSheet'
import TxConfirmSheet from './TxConfirmSheet'


import type { SplitLeg } from './AddExpenseCategory'
import type { SplitValue } from './PeopleSplit'
import type { Account, Category, Template, Transaction } from '@/types'

/** "Aug 26 – Sep 25", as the card's own page names a statement. */
function fmtStatement({ cycleStart, cycleEnd }: { cycleStart: Date, cycleEnd: Date }) {
  const day = (d: Date) => d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
  return `${day(cycleStart)} – ${day(cycleEnd)}`
}

/** Someone who owes you part of a purchase (features/logging/components/PeopleSplit). */
export interface PersonShare {
  name: string
  amount: number
  /** The leg their share is against; none for the whole purchase. */
  category?: string | null
}

export interface AddExpenseProps {
  onCancel?: () => void
  onSaved?: () => void
  /** The row being edited; none to add one. */
  editTx?: Transaction | null
}

// ── Page ───────────────────────────────────────────────────────────────────────

/**
 * onCancel / onSaved let a host close this form instead of navigating.
 *
 * As a route the form IS the page, so back means navigate(-1) and saving means
 * going to the dashboard. The desktop layout renders the same component as an
 * overlay on top of whatever page you were on, where both are wrong:
 * navigate(-1) pops the history entry of the page BEHIND the modal, so
 * dismissing an expense opened over Settings landed you on whatever you had
 * visited before Settings. Saving likewise threw you to the dashboard instead
 * of leaving you where you were.
 *
 * Neither prop is passed by the mobile routes, so the phone behaviour is
 * unchanged by construction.
 */
export default function AddExpense({ onCancel, onSaved, editTx = null }: AddExpenseProps = {}) {
  const isEdit = !!editTx
  const navigate = useNavigate()
  const back = useBack()
  const { showToast } = useToast()

  /* Opened from the wishlist's Buy (features/wishlist/components/Wishlist.tsx): the wish it buys,
     by its stable id, marked as bought once this expense is saved - not
     before, so backing out of the form leaves the wish where it was. */
  const location = useLocation()
  const wishSyncId = !isEdit ? (location.state?.wish ?? null) : null

  const [amountStr,    setAmountStr]    = useState('0')
  const [description,  setDescription]  = useState('')
  const [date,         setDate]         = useState(() => localDateStr(new Date()))
  const [category,     setCategory]     = useState<Category | null>(null)
  const [account,      setAccount]      = useState<Account | null>(null)
  const [catError,     setCatError]     = useState(false)
  const [acctError,    setAcctError]    = useState(false)
  const [showAcctSheet, setShowAcctSheet] = useState(false)
  const [showConfirm,    setShowConfirm]    = useState(false)
  const [showTemplates,  setShowTemplates]  = useState(false)
  const [saving,         setSaving]         = useState(false)
  const [dupWarning,     setDupWarning]     = useState(false)
  const [installMonths,  setInstallMonths]  = useState(0) // 0 = not an installment
  const [overdraw,       setOverdraw]       = useState<{ accountName: string, balance: number, amount: number } | null>(null)
  const [customTerm,     setCustomTerm]     = useState(false)
  const [divideOpen,     setDivideOpen]     = useState(false)
  const [splitLegs,      setSplitLegs]      = useState<SplitLeg[] | null>(null)
  /** [{ name, amount }] owed back to you on this expense. */
  const [people,         setPeople]         = useState<PersonShare[] | null>(null)
  /** The division as it was ENTERED, so reopening the screen restores it. */
  const [peopleSplit,    setPeopleSplit]    = useState<SplitValue | null>(null)

  /* What the one row says once something has been divided. */
  const divideSummary = useMemo(() => {
    const parts = []
    if (splitLegs?.length) parts.push(`Split ${splitLegs.length} ways`)
    if (people?.length) parts.push(`${people.length} owe you ${fmt(people.reduce((s, p) => s + p.amount, 0), account?.currency)}`)
    return parts.length ? parts.join(' · ') : null
  }, [splitLegs, people, account?.currency])

  // Not investments or loans: money reaches those by a transfer, never a purchase.
  const accounts       = useLiveQuery(async () => (await db.accounts.toArray()).filter(isEverydayAccount), [], [])
  const creditAvailMap = useCreditAvailMap(accounts)
  const categories = useLiveQuery(
    () => db.categories.where('type').equals('expense').toArray()
      .then(cs => cs.sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999) || a.name.localeCompare(b.name))),
    [], [],
  )
  /* Quick log hands its parse over as router state; this fills the form once
     the categories and accounts have loaded, so the names it matched can be
     resolved to the objects the pickers expect. */
  useQuickPrefill({
    categories,
    accounts,
    /* REPLACES the form rather than merging into it, because a quick log is
       a new transaction and not an edit of whatever was on screen. Merging
       leaves the previous entry's category and account in place whenever the
       new line does not name them - and quietly keeps installMonths, so a
       second log onto a credit account would inherit a payment plan nobody
       asked for. */
    apply: (p) => {
      setAmountStr(p.amount != null ? numToMoneyStr(p.amount) : '0')
      setDescription(p.description || '')
      setCategory(p.category ?? null)
      setCatChosen(!!p.category)
      setAccount(p.account ?? null)
      if (p.date) setDate(p.date)
      setInstallMonths(0)
      setCustomTerm(false)
      setCatError(false)
      setAcctError(false)
    },
  })

  /* Filling the form from the row being edited.
   
     Waits for categories and accounts, because the pickers want the OBJECTS
     and the row only stores names - the same reason useQuickPrefill above
     waits. Guarded by a ref rather than by "is the field still empty", so
     clearing the note or zeroing the amount is not undone on the next render
     by a hydration that thinks it has not run. */
  const hydrated = useRef(false)
  useEffect(() => {
    if (!isEdit || hydrated.current) return
    // Both default to [], so they are there from the first render.
    if (!categories!.length || !accounts!.length) return
    hydrated.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAmountStr(numToMoneyStr(Math.abs(editTx!.amount ?? 0)))
    setDescription(editTx!.description ?? '')
    if (editTx!.date) setDate(isoToDateInput(editTx!.date))
    setCategory(categories!.find(c => c.name === editTx!.category) ?? null)
    setAccount(accounts!.find(a => a.name === editTx!.account) ?? null)
  }, [isEdit, editTx, categories, accounts])

  /* The category this description has meant before (features/logging/hooks/useCategoryGuess):
     "Jollibee" is Food because that is what it has always been. Only while
     the category is still the app's to choose - one you picked, or one a
     template, a quick log or the row being edited brought, is never replaced
     by a guess. The label under the heading says "From your history" only
     when it WAS history; a built-in merchant, a typo or the category's own
     name in the text is a "Suggested". */
  const guess = useCategoryGuess(description, 'expense', categories!)
  const [catChosen, setCatChosen] = useState(false)
  /* The id the app itself picked, so a guess that stops fitting - "Grab"
     changed to "Office supplies" - is let go of rather than passing for your
     own choice. */
  const [guessedId, setGuessedId] = useState<number | null | undefined>(null)
  const guessed = !isEdit && !catChosen && category != null && category.id === guessedId

  /* Whether leaving would lose something: on a new entry anything typed or
     picked (a quick log or a template counts - you asked for it), on an edit
     anything changed from the row. Asked before Back, the edge swipe or
     system Back throws it away (shared/hooks/useBackGuard.ts). */
  const dirty = isEdit
    ? !!account && (
      parseMoney(amountStr) !== Math.abs(editTx!.amount ?? 0)
      || description.trim() !== String(editTx!.description ?? '').trim()
      || (!!category && category.name !== editTx!.category)
      || account.name !== editTx!.account
      || date !== isoToDateInput(editTx!.date))
    : parseMoney(amountStr) > 0 || description.trim() !== '' || catChosen
      || !!splitLegs?.length || !!people?.length || installMonths > 0
  const leaveGuard = useLeaveGuard(dirty, onCancel ?? back)
  useEffect(() => {
    if (catChosen || isEdit || splitLegs) return
    if (guess) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCategory(prev => (prev?.id === guess.category.id ? prev : guess.category))
      setGuessedId(guess.category.id)
      setCatError(false)
    } else if (guessedId != null) {
      setCategory(prev => (prev?.id === guessedId ? null : prev))
      setGuessedId(null)
    }
  }, [guess, guessedId, catChosen, isEdit, splitLegs])

  const skipConfirmMeta = useLiveQuery(() => db.meta.get('skipConfirm'), [], null)
  const skipConfirm = skipConfirmMeta?.value ?? false

  const amountInputRef = useRef<HTMLInputElement>(null)
  const amount = parseMoney(amountStr)

  // Installments only exist on credit accounts. `amount` is the monthly figure
  // the card or BNPL app quotes -- interest already baked in -- so a 0% term and
  // an interest-bearing term are entered exactly the same way, and the total is
  // always what they actually bill rather than a number we derived.
  const isCredit      = account?.type === 'credit'
  const isInstallment = isCredit && installMonths > 1
  /* Divided, by category or with people. A plan and a division are different
     ways of writing the purchase down - a plan is N charges on the card, a
     division is legs and receivables - and the save path has no way to do
     both, so the form never lets it be asked: with a division on, there is no
     term to pick (see Installment below), and with a term picked there is no
     door to divide. It used to allow both and quietly save the plan without
     the division, while the review sheet still showed it. */
  const isDivided     = !!splitLegs?.length || !!people?.length
  const installTotal  = Math.round(amount * installMonths * 100) / 100
  const installLast   = isInstallment ? monthsAfter(date, installMonths - 1) : null
  const termIsCustom  = customTerm
    || (installMonths > 1 && !INSTALLMENT_TERMS.includes(installMonths))

  /* Which bill the date lands on, and when that bill is due.

     A plan's rows are dated from the day it was bought, one a month, and each
     is billed on the statement running on its date. The field used to be
     called "First payment", and the natural answer to that is the day you
     pay - which is a statement late, and moves every month of the plan with
     it. So the field asks for the purchase date, the day people actually
     know, and this line answers in the terms they were thinking in: the due
     date. Shown too when moving one payment of a plan by hand, which is the
     way out for a plan already saved a month late. */
  const editsPlanPayment = isEdit && isCredit && isInstallmentRow(editTx)
  const billOf = (day: string | null) => {
    const d = parseDateLocal(day)
    return d ? statementFor(account, d) : null
  }
  /* The future is for a plan and nowhere else: a plan whose payments start
     later is dated on, and its later payments are in the future by
     definition - so is moving one. Both the picker's `max` and the check
     below read this, so the one cannot allow what the other refuses. */
  const futureOk = isInstallment || editsPlanPayment
  const dateBill = isInstallment || editsPlanPayment ? billOf(date) : null
  const lastBill = isInstallment ? billOf(installLast) : null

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
    if (acct?.type !== 'credit') { setInstallMonths(0); setCustomTerm(false) }
  }

  /* Takes the division off, so a term can be picked. The category stays as
     the first leg left it - the same pick a non-split save would file under -
     and counts as chosen, so a description's guess does not quietly replace
     what the split screen put there. */
  function clearDivision() {
    if (splitLegs?.length) setCatChosen(true)
    setSplitLegs(null)
    setPeople(null)
    setPeopleSplit(null)
  }

  useEffect(() => {
    const t = setTimeout(() => amountInputRef.current?.focus(), 80)
    return () => clearTimeout(t)
  }, [])

  const handleAmountChange = moneyChangeHandler(setAmountStr, baseDecimals(account?.currency))

  async function onConfirmPress() {
    let err = false
    if (!category && !splitLegs) { setCatError(true);  err = true }
    if (!account)  { setAcctError(true); err = true }
    /* A date after today. The field's max stops the picker, not a date
       typed into it on a computer - and a future row moved the balance at
       once while the lists, which hide what has not happened yet, never
       showed it. A row being edited that was already ahead keeps its date.
       A new installment plan may start ahead - the picker says so, and this
       used to refuse it with "Pick today or an earlier date". */
    if (date > localDateStr(new Date()) && !futureOk && !(isEdit && String(editTx?.date ?? '').slice(0, 10) > localDateStr(new Date()))) {
      showToast('Pick today or an earlier date', 'error')
      err = true
    }
    if (err) return

    /* What this will actually take out of the account.
   
       On an edit the old charge is already in the balance, so checking the
       full new amount would report an overdraw that has been paid for once
       already - "you cannot afford 500" on a 500 expense you made last week.
       Moving it to a DIFFERENT account is the exception: that one is charged
       the whole thing. */
    const draw = !isEdit ? amount
      : (account!.name === editTx!.account ? amount - (editTx!.amount ?? 0) : amount)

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
    if (isEdit) { handleSave(null); return }
    const [y, m, d] = date.split('-').map(Number)
    const dayStart = new Date(y, m - 1, d, 0, 0, 0, 0)
    const dayEnd   = new Date(y, m - 1, d, 23, 59, 59, 999)
    const sameDayTxs = await db.transactions
      .where('date').between(dayStart.toISOString(), dayEnd.toISOString(), true, true)
      .toArray()
    const isDup = sameDayTxs.some(tx =>
      tx.type === 'expense' && tx.amount === amount && tx.account === account!.name
    )
    if (isDup) { setDupWarning(true); return }
    if (skipConfirm) { handleSave(null); return }
    setShowConfirm(true)
  }

  async function handleSave(templateData: Template | null) {
    setSaving(true)
    try {
      /* Editing changes THIS row and nothing else. It never adds one, which
         is why it returns before any of the machinery below: that code posts
         plans, legs and receivables, all of which are new rows.

         txId is left alone on purpose - a refund and a receivable both point
         at it. */
      if (isEdit) {
        await updateTransaction(editTx!, {
          amount,
          description: description.trim(),
          category: category!.name,
          account: account!.name,
          // A plan's payment keeps a date ahead; anything else is capped at now.
          // Never null here: the row has a date, and the field always holds one.
          date: dateInputToIso(date, editTx!.date, undefined, editsPlanPayment) as string,
        })
        showToast('Expense updated')
        leaveGuard.leave(() => { if (onSaved) onSaved(); else back() })
        return
      }

      const now    = new Date()
      const updISO = now.toISOString()
      const count  = isInstallment ? installMonths : 1
      const note   = description.trim()

      // One charge per month, each dated a month after the last. Future dating
      // is the point: getCreditStatus treats everything past the cutoff as
      // outstanding, so the whole plan reduces available credit immediately
      // while only the current month's charge lands on this statement.
      // Shared across the plan's rows so deleting one can remove them all
      // without relying on the "(n/N)" label. Plain property, no index needed.
      const installmentId = count > 1 ? crypto.randomUUID() : null

      const rows: Array<Transaction & { txId: string }> = []
      let   dueOn = date
      /* Every month steps from the day the plan was bought on, not from the
         date before it: a plan bought on the 31st is due Feb 28 and then
         Mar 31, where stepping on from Feb 28 left the rest on the 28th. */
      const firstDay = dueDayOf(date)
      for (let i = 0; i < count; i++) {
        const [y, m, d] = dueOn.split('-').map(Number)
        const txDate = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds())
        rows.push({
          txId:        crypto.randomUUID(),
          type:        'expense',
          amount,
          description: count > 1
            ? `${note || category!.name} (${i + 1}/${count})`
            : note,
          category:    category!.name,
          account:     account!.name,
          date:        txDate.toISOString(),
          synced:      UNSYNCED,
          updatedAt:   updISO,
          ...(installmentId ? { installmentId } : {}),
        })
        dueOn = advanceNextDate(dueOn, 'monthly', firstDay)
      }

      /* One receivable per person, each pointing at this purchase so that
         settling it refunds the category rather than counting as income.

         `count === 1` is no longer where a division is dropped: the form does
         not let a plan and a division exist together (isDivided), so a plan
         never arrives here with people or legs. It stays as the guard that a
         receivable is never pinned to one month of a plan. */
      const shares = (count === 1 ? (people ?? []) : []).filter(p => p.name && p.amount > 0)

      /**
       * One receivable per person, each pointing at the leg its share is for.
       *
       * `byCategory` maps a category name to the leg written for it. A person
       * pinned to Groceries settles against the Groceries row, so repaying
       * refunds Groceries - not whichever leg happened to be written first,
       * which is what every share used to do regardless of what it was for.
       * Unpinned falls back to that first leg, which is both the old
       * behaviour and the right one when there is only one leg to point at.
       *
       * @param txId  the fallback leg
       * @param categoryName  the fallback category
       */
      const openReceivables = async (txId: string | null, categoryName: string, byCategory: Record<string, { txId: string | null, category: string }> = {}) => {
        for (const p of shares) {
          const pinned = p.category ? byCategory[p.category] : null
          await db.debts.add({
            name:           p.name,
            contact:        p.name,
            amount:         p.amount,
            amountPaid:     0,
            type:           'owed_to_me',
            dueDate:        null,
            notes:          note || pinned?.category || categoryName,
            createdAt:      updISO,
            sourceTxId:     pinned?.txId ?? txId,
            sourceCategory: pinned?.category ?? categoryName,
            synced:         UNSYNCED,
            updatedAt:      updISO,
          })
        }
      }

      /* A split is N rows and one balance move, so it does not go through the
         loop above - postSplitExpense owns both. */
      if (splitLegs && count === 1) {
        const { ids } = await postSplitExpense({
          account: account!.name,
          date: rows[0].date,
          description: note || undefined,
          legs: splitLegs,
          allowOverdraw: true,
        })
        const legRows = await Promise.all(ids.map(id => db.transactions.get(id)))
        const byCategory: Record<string, { txId: string | null, category: string }> = {}
        legRows.forEach((row, i) => {
          const name = splitLegs[i]?.category
          if (name && !byCategory[name]) {
            byCategory[name] = { txId: row?.txId ?? null, category: name }
          }
        })
        await openReceivables(legRows[0]?.txId ?? null, splitLegs[0].category, byCategory)
        if (templateData) await saveTemplate(templateData)
        if (wishSyncId) await markBought(wishSyncId, legRows[0]?.txId ?? null).catch(e => console.warn('[AddExpense] wish not marked:', e))
        showToast(shares.length
          ? `Split ${splitLegs.length} ways · ${shares.length} owe you`
          : `Split across ${splitLegs.length} categories`)
        leaveGuard.leave(() => { if (onSaved) onSaved(); else homeAfterSave(navigate) })
        return
      }

      await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
        await db.transactions.bulkAdd(rows)
        // One adjustment for the whole plan -- same net effect as applying each
        // row, without re-reading the account once per month.
        await applyBalanceEffect({
          type:    'expense',
          amount:  Math.round(amount * count * 100) / 100,
          account: account!.name,
        })
      })
      /* Outside the transaction above, and deliberately: it writes to a table
         that block does not name, and widening the scope to include `debts`
         would make the expense itself fail if a receivable did. The expense is
         the fact; the receivable is a note to chase someone. */
      await openReceivables(rows[0].txId, category!.name)

      if (templateData) await saveTemplate(templateData)
      if (wishSyncId) await markBought(wishSyncId, rows[0].txId).catch(e => console.warn('[AddExpense] wish not marked:', e))
      showToast(shares.length ? `Expense saved · ${shares.length} owe you`
              : count > 1 ? `${count} payments scheduled`
              : 'Expense saved')
      // Home in place of the form: back from there is the page you added
      // from, not an empty form to fill in again.
      leaveGuard.leave(() => { if (onSaved) onSaved(); else homeAfterSave(navigate) })
    } catch (e) {
      console.error('[AddExpense] save failed:', e)
      showToast('Failed to save expense', 'error')
      setSaving(false)
    }
  }

  function applyTemplate(tpl: Template) {
    if (tpl.amount) setAmountStr(numToMoneyStr(tpl.amount))
    if (tpl.description) setDescription(tpl.description)
    const cat = (categories ?? []).find(c => c.name === tpl.category)
    const acct = (accounts ?? []).find(a => a.name === tpl.account)
    if (cat)  { setCategory(cat); setCatChosen(true); setCatError(false) }
    if (acct) chooseAccount(acct)
  }

  /* Rendered INSTEAD of the form, not over it. A full-screen overlay has to
     paint its own background, and in dark mode the app's is a gradient on
     <html> with a transparent body - so any slab of flat colour reads as the
     wrong background rather than as a new screen. Swapping the tree keeps
     every draft field alive in this component's state while letting the real
     background show. */
  if (divideOpen) {
    return (
        <DivideScreen
        open={divideOpen}
        onClose={() => setDivideOpen(false)}
        total={amount}
        currency={account?.currency}
        categories={categories ?? []}
        initialCategory={category}
        initialLegs={splitLegs
          ? splitLegs.slice(1).map(l => ({
              cat: (categories ?? []).find(c => c.name === l.category),
              amountStr: String(l.amount),
            }))
          : null}
        initialSplit={peopleSplit}
        onApply={({ legs, people: shares, split }: { legs: SplitLeg[] | null, people: PersonShare[] | null, split: SplitValue | null }) => {
          setSplitLegs(legs)
          setPeople(shares)
          setPeopleSplit(split)
          /* A division and a term are exclusive. The door to this screen is
             hidden once a term is picked, so the one term that can still be
             here is a custom one with nothing typed in yet: let it go, so
             the form is not left holding a plan next to a split. */
          if (legs?.length || shares?.length) { setInstallMonths(0); setCustomTerm(false) }
          /* A split supplies its own categories; the rail's single pick no
             longer means anything, but the first leg is still what a
             non-split save would file under. */
          if (legs?.length) {
            const first = (categories ?? []).find(c => c.name === legs[0].category)
            if (first) setCategory(first)
          }
          setDivideOpen(false)
        }}
      />
    )
  }

  return (
    <div className="flex flex-col bg-transparent pb-6">
      {/* ── Header ── */}
      {/* Three columns, the outer two the same width, so the title sits in
          the true centre whatever is either side of it - a 36px back button
          on one, the wider Templates pill (or nothing) on the other - the way
          every SubPage title does. */}
      {/* Pinned while the form scrolls under it, the way every page's
          header is (ui/PinnedTop.tsx). */}
      <PinnedTop className="shrink-0">
        <header className="relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-5 pt-safe-header pb-2 shrink-0">
          <IconButton label="Back" className="justify-self-start" onClick={leaveGuard.tryLeave}>
            <IconChevronLeft />
          </IconButton>
          <h1 className="text-base font-semibold text-slate-800 dark:text-white text-center truncate">
            {isEdit ? 'Edit expense' : 'Add expense'}
          </h1>
          {/* Templates start a new entry from a saved one, which is the opposite
              of editing a particular row. */}
          {!isEdit && (
            /* An icon, as the Back beside it is. "Templates" in words sat hard
               against the centred title on a narrow phone. */
            <IconButton label="Templates" className="justify-self-end" onClick={() => setShowTemplates(true)}>
              <IconTemplate size={17} />
            </IconButton>
          )}
        </header>
      </PinnedTop>

      {/* ── Amount ── */}
      <div className="flex flex-col items-center px-6 pt-12 pb-12 shrink-0">
        {/* The primitive, not a raw input, and the reason is the mark: it is
            glued to the first digit rather than sitting beside it, so a
            dollar expense reads "$40" while you type instead of a bare "40".
            See shared/ui/AmountInput.tsx - this is the `page` size. */}
        <AmountInput
          ref={amountInputRef}
          size="page"
          value={amountStr === '0' ? '' : amountStr}
          onChange={handleAmountChange}
          currency={account?.currency}
          placeholder={zeroAmount(account?.currency)}
          label="Amount"
        />
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 tracking-wide">
          {isInstallment ? 'Amount per month' : 'Amount'}
        </p>
        {/* What that is in the ledger's currency, and the rate it used.
            Renders nothing at all unless this account is held in another
            currency, which is every account for most people. */}
        <ConversionChip
          amount={parseMoney(amountStr)}
          currency={account?.currency}
          className="mt-3"
        />
      </div>

      {/* ── Form fields ── */}
      <div className="px-4 flex flex-col gap-4">

        {/* Description */}
        <div>
          <SectionLabel>Description</SectionLabel>
          <div className={fieldFrame()}>
            <input
              type="text"
              placeholder="Optional"
              value={description}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDescription(e.target.value)}
              className="flex-1 bg-transparent text-sm text-slate-800 dark:text-white
                placeholder-slate-400 dark:placeholder-slate-500 outline-none min-w-0"
              maxLength={100}
            />
          </div>
        </div>

        <AddExpenseCategory
          catError={catError}
          category={category}
          guessed={guessed}
          guess={guess}
          splitLegs={splitLegs}
          setDivideOpen={setDivideOpen}
          categories={categories}
          setCategory={setCategory}
          setCatChosen={setCatChosen}
          setCatError={setCatError}
          amount={amount}
          isInstallment={isInstallment}
          isEdit={isEdit}
          divideSummary={divideSummary}
        />

        {/* Account */}
        <div>
          <SectionLabel>Account</SectionLabel>
          <AccountSelectRow
            account={account}
            creditAvailable={account ? creditAvailMap?.[account.name] : null}
            error={acctError}
            onClick={() => { setAcctError(false); setShowAcctSheet(true) }}
          />
        </div>

        <AddExpenseInstallment
          isCredit={isCredit}
          isEdit={isEdit}
          isDivided={isDivided}
          clearDivision={clearDivision}
          setCustomTerm={setCustomTerm}
          setInstallMonths={setInstallMonths}
          termIsCustom={termIsCustom}
          installMonths={installMonths}
          isInstallment={isInstallment}
          amount={amount}
          account={account}
          installTotal={installTotal}
          dateBill={dateBill}
          lastBill={lastBill}
          date={date}
          installLast={installLast}
        />

        {/* Date — last */}
        <div>
          <SectionLabel>{isInstallment ? 'Purchase date' : 'Date'}</SectionLabel>
          <div className={fieldFrame()}>
            <span className="text-slate-400 dark:text-slate-500 shrink-0"><IconCalendar /></span>
            <DateInput
              aria-label="Date"
              value={date}
              /* The future is allowed for a plan, and nowhere else - see
                 futureOk. */
              max={futureOk ? undefined : localDateStr(new Date())}
              onChange={(e: { target: { value: string } }) => e.target.value && setDate(e.target.value)}

              className="flex-1 min-w-0 bg-transparent text-sm font-medium text-slate-800 dark:text-white outline-none"
            />
          </div>
          {dateBill && (
            <p className="text-11 text-slate-500 dark:text-slate-400 mt-2 px-1">
              {isInstallment
                ? `First payment ${dateBill.due ? `due ${fmtShortDate(dateBill.due)}, ` : ''}on the ${fmtStatement(dateBill)} statement`
                : `${dateBill.due ? `Due ${fmtShortDate(dateBill.due)}, on` : 'On'} the ${fmtStatement(dateBill)} statement`}
            </p>
          )}
        </div>

      </div>

      <div className="px-4 pt-5">
        <Button size="lg" block onClick={onConfirmPress} disabled={saving || amount <= 0}>
          {isEdit ? (saving ? 'Saving…' : 'Save changes')
            : isInstallment ? 'Review installment' : 'Review expense'}
        </Button>
      </div>

      {/* ── Sheets ── */}
      <AccountPickerSheet
        open={showAcctSheet}
        onClose={() => setShowAcctSheet(false)}
        accounts={accounts ?? []}
        selected={account}
        onSelect={chooseAccount}
      />
      <TxConfirmSheet
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleSave}
        saving={saving}
        type="expense"
        amount={amount}
        description={description}
        category={category}
        splitLegs={isInstallment ? null : splitLegs}
        people={isInstallment ? null : people}
        catByName={Object.fromEntries((categories ?? []).map(c => [c.name, c]))}
        account={account}
        onSaveTemplate={() => {}}
        installment={isInstallment ? {
          months:     installMonths,
          monthly:    amount,
          total:      installTotal,
          // When each is due, as the form's line says; the billing dates if the card has no due day.
          firstLabel: dateBill?.due ? fmtShortDate(dateBill.due) : fmtDateLabel(date),
          lastLabel:  lastBill?.due ? fmtShortDate(lastBill.due) : fmtDateLabel(installLast!),
        } : null}
      />
      <TemplatePickerSheet
        open={showTemplates}
        onClose={() => setShowTemplates(false)}
        type="expense"
        onSelect={applyTemplate}
      />
      <OverdrawWarningSheet
        open={!!overdraw}
        onClose={() => setOverdraw(null)}
        onSaveAnyway={() => { setOverdraw(null); continueAfterBalanceCheck() }}
        accountName={overdraw?.accountName}
        balance={overdraw?.balance}
        amount={overdraw?.amount}
      />
      <DupWarningSheet
        open={dupWarning}
        onClose={() => setDupWarning(false)}
        onSaveAnyway={() => { if (skipConfirm) { handleSave(null) } else { setShowConfirm(true) } }}
        amount={amount}
        account={account}
        type="expense"
        date={date}
      />
      {/* Before what you typed is thrown away (shared/hooks/useBackGuard.ts). */}
      <DiscardSheet open={leaveGuard.asking} onKeep={leaveGuard.keep} onDiscard={leaveGuard.discard} />
    </div>
  )
}
