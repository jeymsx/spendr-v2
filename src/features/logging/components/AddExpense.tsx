import { useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import db from '@/db/db'
import AccountSelectRow from '@/features/accounts/components/AccountSelectRow'
import { useCreditAvailMap } from '@/features/accounts/hooks/useCreditAvailMap'
import { isEverydayAccount } from '@/features/accounts/lib/accountMeta'
import { useExpenseFormState } from '@/features/logging/hooks/useExpenseFormState'
import { useExpenseGuess } from '@/features/logging/hooks/useExpenseGuess'
import { useExpenseHandlers } from '@/features/logging/hooks/useExpenseHandlers'
import { useExpenseHydrate } from '@/features/logging/hooks/useExpenseHydrate'
import { useExpenseLeaveGuard } from '@/features/logging/hooks/useExpenseLeaveGuard'
import { useExpenseSave } from '@/features/logging/hooks/useExpenseSave'
import { useGuessAutoPick } from '@/features/logging/hooks/useGuessAutoPick'
import { useQuickPrefill } from '@/features/logging/hooks/useQuickPrefill'
import { expensePlan } from '@/features/logging/lib/expensePlan'
import { useBack } from '@/shared/hooks/useBack'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { baseDecimals } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler, numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import { fieldFrame } from '@/shared/ui/Field'
import SectionLabel from '@/shared/ui/SectionLabel'

import AddExpenseAmount from './AddExpenseAmount'
import AddExpenseCategory from './AddExpenseCategory'
import AddExpenseDate from './AddExpenseDate'
import AddExpenseHeader from './AddExpenseHeader'
import AddExpenseInstallment from './AddExpenseInstallment'
import AddExpenseSheets from './AddExpenseSheets'
import DivideScreen from './DivideScreen'

import type { Transaction } from '@/types'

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

  const {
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
  } = useExpenseFormState()

  // Not investments or loans: money reaches those by a transfer, never a purchase.
  const accounts = useLiveQuery(async () => (await db.accounts.toArray()).filter(isEverydayAccount), [], [])
  const creditAvailMap = useCreditAvailMap(accounts)
  const categories = useLiveQuery(
    () =>
      db.categories
        .where('type')
        .equals('expense')
        .toArray()
        .then(cs => cs.sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999) || a.name.localeCompare(b.name))),
    [],
    [],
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
    apply: p => {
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

  useExpenseHydrate({
    isEdit,
    editTx,
    categories,
    accounts,
    setAmountStr,
    setDescription,
    setDate,
    setCategory,
    setAccount,
  })

  const { guess, catChosen, setCatChosen, guessedId, setGuessedId, guessed } = useExpenseGuess({
    description,
    categories: categories!,
    isEdit,
    category,
  })

  const leaveGuard = useExpenseLeaveGuard({
    isEdit,
    editTx,
    account,
    category,
    amountStr,
    description,
    date,
    catChosen,
    splitLegs,
    people,
    installMonths,
    goBack: onCancel ?? back,
  })
  useGuessAutoPick({ guess, guessedId, catChosen, isEdit, splitLegs, setCategory, setGuessedId, setCatError })

  const skipConfirmMeta = useLiveQuery(() => db.meta.get('skipConfirm'), [], null)
  const skipConfirm = skipConfirmMeta?.value ?? false

  const amountInputRef = useRef<HTMLInputElement>(null)
  const amount = parseMoney(amountStr)

  const {
    isCredit,
    isInstallment,
    isDivided,
    installTotal,
    installLast,
    termIsCustom,
    editsPlanPayment,
    futureOk,
    dateBill,
    lastBill,
  } = expensePlan({ account, installMonths, customTerm, amount, date, isEdit, editTx, splitLegs, people })

  const { chooseAccount, clearDivision, applyTemplate, applyDivision } = useExpenseHandlers({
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
  })

  useEffect(() => {
    const t = setTimeout(() => amountInputRef.current?.focus(), 80)
    return () => clearTimeout(t)
  }, [])

  const handleAmountChange = moneyChangeHandler(setAmountStr, baseDecimals(account?.currency))

  const { onConfirmPress, continueAfterBalanceCheck, handleSave } = useExpenseSave({
    isEdit,
    editTx,
    amount,
    description,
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
  })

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
        initialLegs={
          splitLegs
            ? splitLegs.slice(1).map(l => ({
                cat: (categories ?? []).find(c => c.name === l.category),
                amountStr: String(l.amount),
              }))
            : null
        }
        initialSplit={peopleSplit}
        onApply={applyDivision}
      />
    )
  }

  return (
    <div className="flex flex-col bg-transparent pb-6">
      <AddExpenseHeader isEdit={isEdit} onBack={leaveGuard.tryLeave} onTemplates={() => setShowTemplates(true)} />

      <AddExpenseAmount
        amountInputRef={amountInputRef}
        amountStr={amountStr}
        onChange={handleAmountChange}
        currency={account?.currency}
        isInstallment={isInstallment}
      />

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
            onClick={() => {
              setAcctError(false)
              setShowAcctSheet(true)
            }}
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

        <AddExpenseDate
          date={date}
          setDate={setDate}
          isInstallment={isInstallment}
          futureOk={futureOk}
          dateBill={dateBill}
        />
      </div>

      <div className="px-4 pt-5">
        <Button size="lg" block onClick={onConfirmPress} disabled={saving || amount <= 0}>
          {isEdit ? (saving ? 'Saving…' : 'Save changes') : isInstallment ? 'Review installment' : 'Review'}
        </Button>
      </div>

      <AddExpenseSheets
        accounts={accounts}
        categories={categories}
        account={account}
        category={category}
        amount={amount}
        description={description}
        date={date}
        saving={saving}
        skipConfirm={skipConfirm}
        isInstallment={isInstallment}
        installMonths={installMonths}
        installTotal={installTotal}
        installLast={installLast}
        dateBill={dateBill}
        lastBill={lastBill}
        splitLegs={splitLegs}
        people={people}
        showAcctSheet={showAcctSheet}
        setShowAcctSheet={setShowAcctSheet}
        showConfirm={showConfirm}
        setShowConfirm={setShowConfirm}
        showTemplates={showTemplates}
        setShowTemplates={setShowTemplates}
        overdraw={overdraw}
        setOverdraw={setOverdraw}
        dupWarning={dupWarning}
        setDupWarning={setDupWarning}
        chooseAccount={chooseAccount}
        applyTemplate={applyTemplate}
        handleSave={handleSave}
        continueAfterBalanceCheck={continueAfterBalanceCheck}
        leaveGuard={leaveGuard}
      />
    </div>
  )
}
