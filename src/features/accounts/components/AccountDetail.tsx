import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { payLoan, recordValue, postFinanceCharge } from '@/db/accountWrites'
import db from '@/db/db'
import { postCardPayment } from '@/db/txHelpers'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { INVESTMENT_KIND_LABEL } from '@/features/accounts/lib/accountMeta'
import { cardDue, statementDueDate, daysToDue } from '@/features/accounts/lib/creditBills'
import { getCreditStatus, getNextCycleRange, cutoffDayOf } from '@/features/accounts/lib/creditCycle'
import { creditStatements } from '@/features/accounts/lib/creditStatements'
import { estimateFinanceCharge, financeChargeLogged } from '@/features/accounts/lib/financeCharge'
import { investmentStatus } from '@/features/accounts/lib/investments'
import { loanStatus } from '@/features/accounts/lib/loans'
import { allocateGoals } from '@/features/goals/lib/goals'
import OverdrawWarningSheet from '@/features/logging/components/OverdrawWarningSheet'
import TxDetailSheet from '@/features/transactions/components/TxDetailSheet'
import { editTransaction } from '@/features/transactions/lib/editTransaction'
import { receivedAmount } from '@/features/transactions/lib/transferLegs'
import PageHeader from '@/shared/components/PageHeader'
import { useBack } from '@/shared/hooks/useBack'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import useRates from '@/shared/hooks/useRates'
import { MONEY_OUT } from '@/shared/lib/tones'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'

import AccountDetailBody from './accountDetail/AccountDetailBody'
import AccountDetailCard from './accountDetail/AccountDetailCard'
import AccountDetailEarmarks from './accountDetail/AccountDetailEarmarks'
import AccountDetailHero from './accountDetail/AccountDetailHero'
import AccountDetailLate from './accountDetail/AccountDetailLate'
import AccountDetailTrend from './accountDetail/AccountDetailTrend'
import { AccountFormSheet, QrViewerModal, TYPE_LABEL, fmt, nextOccurrenceDate } from './Accounts'
import CardPaymentSheet from './CardPaymentSheet'
import LoanPaySheet from './LoanPaySheet'
import { TREND_RANGES, buildTrend, IconChevronLeft, IconQr, DAY_MS } from './Trend'
import UpdateValueSheet from './UpdateValueSheet'

import type { DetailTx } from './DetailParts'
import type { AccountPrefill } from './form/AccountFormSheet'
import type { CardDue } from '@/features/accounts/lib/creditBills'
import type { Account, Transaction } from '@/types'

/** A ledger row, with what the account held after it. */
export type RunningTx = Transaction & { balAfter: number }

/** A figure in the account's own currency. */
export type AcctFmt = (v: number | undefined) => string

/** A card's standing (getCreditStatus), and the dates round it. */
export type CreditData = ReturnType<typeof getCreditStatus<RunningTx>> & {
  nextStart: Date
  nextEnd: Date
  stmtDue: Date | null
  stmtDays: number | null
  /** What the payment sheet says it is due by, and whether that has passed. */
  due: CardDue | null
  dueSoon: boolean | null
  tone: 'none' | 'paid' | 'owing'
}

/** How late a card's statement is, and what the bank is likely to add. */
export type LateInfo = ReturnType<typeof estimateFinanceCharge> & {
  daysLate: number | null
  alreadyLogged: boolean
}

export type InvestmentStatus = ReturnType<typeof investmentStatus>
export type LoanInfo = ReturnType<typeof loanStatus>

/** A payment held back by the overdraw warning, to retry as it was. */
interface PayOverdraw {
  accountName?: string
  balance?: number
  shortAmount?: number
  amount: number
  sourceAmount: number | null
  from: Account | null
}

/**
 * One account, as a page rather than a sheet.
 *
 * It was a bottom sheet, which capped it at 92vh with the list showing behind
 * and put a hard ceiling on how much could ever go on it. As a route it gets
 * the whole viewport, a real history entry (so the hardware back button and a
 * shared link both work), and room to grow per account type.
 *
 * The layout follows the platform convention for a detail screen: a back
 * chevron and a centred title, the object's own identity below it, then the
 * one number you came for, set large and centred, then the supporting detail.
 * The identity is the actual brand card face - the same `.acct-card` material
 * as the Accounts list - so tapping a card takes you to a bigger version of
 * the thing you tapped rather than to an unrelated screen.
 */
export default function AccountDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const accounts = useLiveQuery(() => db.accounts.toArray(), [])
  const transactions = useLiveQuery(() => db.transactions.toArray(), [])
  const categories = useLiveQuery(() => db.categories.toArray(), [])
  // Every goal, not just this account's, because the split depends on them.
  // A goal higher up the list can drain this balance before the goals shown
  // here ever see it, so allocating from a filtered set would overstate them.
  const goals = useLiveQuery(() => db.goals.toArray(), [], [])

  // Category name -> {icon, color}, so a ledger row can show the same emoji
  // and tint the Transactions page shows.
  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])

  // 1m is the old fixed behaviour, so the page opens on what it always showed.
  const [trendRange, setTrendRange] = useState('1m')
  const [selectedTx, setSelectedTx] = useState<DetailTx | null>(null)
  const [qrVisible, setQrVisible] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [formPrefill, setFormPrefill] = useState<AccountPrefill | null>(null)

  // Route params are strings; account ids are numbers from Dexie.
  const account = useMemo(() => (accounts ?? []).find(a => String(a.id) === String(id)), [accounts, id])

  /* Every figure on this page is one account's, so it is formatted in that
     account's currency rather than the ledger's. A local wrapper rather than
     a second argument on fifteen calls: the argument is the same every time,
     and forgetting it on one of them is how a dollar card ends up showing one
     peso figure among fourteen dollar ones.

     The child-account row is the one exception and passes its own - a
     sub-account can be held in a different currency from its parent. */
  const baseCurrency = useBaseCurrency()
  const { table: rates } = useRates()

  const acctFmt = useCallback((v: number | undefined) => fmt(v, account?.currency), [account?.currency])

  /* Back to where you came from - Home's card, the list scrolled halfway -
     not always to the list: going there by a new navigation dropped the
     list's scroll and grew the history, so the system Back reopened this
     page. The list when there is nothing behind (shared/hooks/useBack.ts). */
  const back = useBack('/accounts')

  // Deleting from the edit sheet leaves this page pointing at a row that is
  // gone. Landing on "not found" after deleting something yourself reads as a
  // fault, so a delete that happens while you are here returns you to the
  // list; a URL that never resolved still gets the explanation below.
  //
  // The flag is set INSIDE the effect, not during render. Writing a ref while
  // rendering is idempotent here and worked, but render is allowed to run and
  // be thrown away under concurrent React, and a "have I ever seen this
  // account" flag set by a discarded render is how you get sent back to the
  // list for an account that still exists.
  const hadAccount = useRef(false)
  useEffect(() => {
    if (account) {
      hadAccount.current = true
      return
    }
    if (accounts && hadAccount.current) navigate('/accounts', { replace: true })
  }, [accounts, account, navigate])

  /* Keyed on the NAME, and reading the name, so the dependency list is
     honest rather than narrowed behind a disable. `account` comes from a
     .find() and is a fresh object every render; depending on it would
     recompute this filter over every transaction on each pass. */
  const accountName = account?.name
  const acctTxs = useMemo(() => {
    if (!accountName) return []
    return (transactions ?? [])
      .filter(tx => tx.account === accountName || tx.fromAccount === accountName || tx.toAccount === accountName)
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  }, [transactions, accountName])

  // Running balance, newest first: start at the current balance and reverse
  // each transaction to recover the balance before it. getCreditStatus is
  // handed these rows rather than the raw ones so its charge and payment
  // buckets keep the field the ledger renders.
  const txsWithRunning = useMemo((): RunningTx[] => {
    if (!account) return []
    const acctIsCredit = account.type === 'credit'
    let bal = account.balance ?? 0
    return acctTxs.map(tx => {
      const balAfter = bal
      if (tx.type === 'expense' && tx.account === account.name) bal += tx.amount ?? 0
      else if (tx.type === 'inflow' && tx.account === account.name) bal -= tx.amount ?? 0
      else if (tx.type === 'transfer') {
        if (tx.fromAccount === account.name) bal += tx.amount ?? 0
        // What arrived, which is the received leg across currencies.
        if (tx.toAccount === account.name) bal += acctIsCredit ? receivedAmount(tx) : -receivedAmount(tx)
      }
      return { ...tx, balAfter }
    })
  }, [acctTxs, account])

  /**
   * How late this statement is, and what the bank is likely to add for it.
   *
   * Kept out of creditData because it is a different question: creditData
   * says what the card holds, this says what happens if you leave it. Both
   * derive from the same status, and neither writes anything - the charge is
   * only written when you press the button, because a finance charge is the
   * bank's to decide and this is an estimate of it.
   */
  const lateInfo = useMemo((): LateInfo | null => {
    if (!account || account.type !== 'credit') return null
    const status = getCreditStatus(account, txsWithRunning)
    const due = statementDueDate(status.cycleEnd, account.dueDate)
    const days = daysToDue(due, new Date())
    const late = days == null ? null : -days
    return {
      ...estimateFinanceCharge({
        account,
        outstanding: status.stmtOutstanding,
        minimumDue: status.minimumDue,
        daysLate: late,
      }),
      daysLate: late,
      /* Once one is logged the offer has to go. Logging raises the balance,
         which keeps the statement late and makes the next estimate bigger -
         so the button would sit there compounding itself on every tap. */
      alreadyLogged: financeChargeLogged({
        transactions: txsWithRunning,
        accountName: account.name,
        since: due,
      }),
    }
  }, [account, txsWithRunning])

  const { showToast } = useToast()
  const [loggingCharge, setLoggingCharge] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [paying, setPaying] = useState(false)
  const [payOverdraw, setPayOverdraw] = useState<PayOverdraw | null>(null)
  /* A ref as well as the state, because the state guard only takes effect on
     the next render - two taps inside one frame, or a re-render landing
     mid-write, would both get past it. This is a button that writes money;
     the guard has to be synchronous. */
  const chargeInFlight = useRef(false)

  /* Writes the estimate as an ordinary expense on the card - which is exactly
     what the bank does - so the balance, the available credit and Insights all
     pick it up with no special handling anywhere. Editable afterwards like any
     other transaction, which is the point of writing a row rather than
     inventing a derived figure. */
  /**
   * Pay the card.
   *
   * The overdraw check lives inside postCardPayment, in the same decision as
   * the write, so a balance that moved between opening the sheet and swiping
   * cannot slip past it. OverdrawError comes back out here and becomes the
   * warning sheet, which retries with the flag set - the same shape the bill
   * page uses for Post now.
   */
  const handlePay = useCallback(
    async ({
      amount,
      from,
      sourceAmount = null,
      force = false,
    }: {
      amount: number
      from: Account | null
      sourceAmount?: number | null
      force?: boolean
    }) => {
      if (!account || !from || !(amount > 0)) return
      setPaying(true)
      try {
        await postCardPayment({
          cardName: account.name,
          fromName: from.name,
          amount,
          sourceAmount,
          allowOverdraw: force,
        })
        setPayOpen(false)
        setPayOverdraw(null)
        showToast(`Paid ${fmt(amount, account.currency)} to ${account.name}`)
      } catch (e) {
        // An OverdrawError, or whatever else the write threw.
        const err = e as { name?: string; message?: string; account?: string; balance?: number; amount?: number } | null
        if (err?.name === 'OverdrawError') {
          /* The warning is about the account the money LEAVES, in its own
           currency - which is what the error carries. `amount` and
           `sourceAmount` ride along unchanged for the retry. It read
           `e.accountName`, which OverdrawError has never set, so the sheet
           named no account at all. */
          setPayOverdraw({
            accountName: err.account,
            balance: err.balance,
            shortAmount: err.amount,
            amount,
            sourceAmount,
            from,
          })
        } else {
          console.error('[AccountDetail] card payment failed:', e)
          showToast(
            err?.message && /no exchange rate/i.test(err.message)
              ? err.message
              : 'Could not record the payment. Try again.',
            'error',
          )
        }
      } finally {
        setPaying(false)
      }
    },
    [account, showToast],
  )

  const logFinanceCharge = useCallback(async () => {
    if (!account || !lateInfo?.canEstimate || lateInfo.total <= 0) return
    if (chargeInFlight.current) return
    chargeInFlight.current = true
    setLoggingCharge(true)
    try {
      // Filed under Fees & Charges, which is created here when this ledger does not have it.
      await postFinanceCharge({ accountName: account.name, amount: lateInfo.total })
      showToast(`Logged ${fmt(lateInfo.total, account.currency)} finance charge`)
    } catch (e) {
      console.error('[AccountDetail] finance charge failed:', e)
      showToast('Could not log the charge. Try again.', 'error')
    } finally {
      chargeInFlight.current = false
      setLoggingCharge(false)
    }
  }, [account, lateInfo, showToast])

  const creditData = useMemo((): CreditData | null => {
    if (!account || account.type !== 'credit') return null
    const status = getCreditStatus(account, txsWithRunning)
    // From the account, so a card with only a Statement day gets the open cycle getCreditStatus used above.
    const { cycleStart: nextStart, cycleEnd: nextEnd } = getNextCycleRange(cutoffDayOf(account))
    const dueDate = nextOccurrenceDate(account.dueDate)
    /* The CLOSED statement's own due date, and the days left to it.
       statementDueDate can return a date in the past, which is the point -
       nextOccurrence always answers with a future one and would tell an
       overdue card it had a fortnight. */
    const stmtDue = statementDueDate(status.cycleEnd, account.dueDate)
    const stmtDays = daysToDue(stmtDue, new Date())
    return {
      ...status,
      nextStart,
      nextEnd,
      stmtDue,
      stmtDays,
      // minimumDue now comes from ...status, which caps it at what is still
      // owed rather than printing the account's stored figure regardless.
      /* What the payment sheet says it is due by: the statement's date, not
         the next time the due day comes round - on the due date itself that
         is already next month. */
      due: cardDue(status, account.dueDate),
      dueSoon: dueDate && (dueDate.getTime() - new Date().getTime()) / DAY_MS <= 7,
      tone: !status.hasStatement ? 'none' : status.stmtPaid ? 'paid' : 'owing',
    }
  }, [account, txsWithRunning])

  /* Every statement the card has closed, for the link to their history and
     for when the last one was paid (features/accounts/lib/creditStatements.ts). */
  const statements = useMemo(
    () => (account?.type === 'credit' ? creditStatements(account, txsWithRunning) : []),
    [account, txsWithRunning],
  )

  const isCredit = account?.type === 'credit'
  /* A loan is read the way a card is - by what you owe, which goes DOWN as
     you pay - so its trend runs through buildTrend's owed branch and its
     figure is the stored balance turned positive. An investment is read by
     its value, like any balance. */
  const isLoan = account?.type === 'loan'
  const isInvestment = account?.type === 'investment'
  const isOwed = isCredit || isLoan

  const invStatus = useMemo(
    () => (isInvestment ? investmentStatus(account, transactions ?? []) : null),
    [isInvestment, account, transactions],
  )
  const loanInfo = useMemo(
    () => (isLoan ? loanStatus(account, transactions ?? []) : null),
    [isLoan, account, transactions],
  )

  const totalUsed = isCredit
    ? (creditData?.currentBalance ?? 0)
    : isLoan
      ? (loanInfo?.owed ?? 0)
      : (account?.balance ?? 0)

  const range = useMemo(() => TREND_RANGES.find(r => r.key === trendRange) ?? TREND_RANGES[3], [trendRange])
  const trend = useMemo(() => {
    if (!accountName) return []
    return buildTrend(acctTxs, accountName, isOwed, totalUsed, range)
  }, [acctTxs, accountName, isOwed, totalUsed, range])

  const [valueOpen, setValueOpen] = useState(false)
  const [valueSaving, setValueSaving] = useState(false)
  const [loanPayOpen, setLoanPayOpen] = useState(false)
  const [loanPaying, setLoanPaying] = useState(false)

  const saveValue = useCallback(
    async (value: number) => {
      if (!account) return
      setValueSaving(true)
      try {
        const { delta } = await recordValue(account, value, new Date().toISOString())
        setValueOpen(false)
        showToast(
          Math.abs(delta) < 0.005
            ? 'Value confirmed'
            : `Value updated, ${delta > 0 ? 'up' : 'down'} ${fmt(Math.abs(delta), account.currency)}`,
        )
      } catch (e) {
        console.error('[AccountDetail] value update failed:', e)
        showToast('Could not save the value. Try again.', 'error')
      } finally {
        setValueSaving(false)
      }
    },
    [account, showToast],
  )

  const handleLoanPay = useCallback(
    async ({ amount, from }: { amount: number; from: Account | null }) => {
      if (!account || !from || !(amount > 0)) return
      setLoanPaying(true)
      try {
        const { interest } = await payLoan({
          loan: account,
          from: from.name,
          amount,
          dateIso: new Date().toISOString(),
        })
        setLoanPayOpen(false)
        showToast(
          interest > 0.005
            ? `Paid ${fmt(amount, account.currency)}, ${fmt(interest, account.currency)} of it interest`
            : `Paid ${fmt(amount, account.currency)} to ${account.name}`,
        )
      } catch (e) {
        console.error('[AccountDetail] loan payment failed:', e)
        showToast('Could not record the payment. Try again.', 'error')
      } finally {
        setLoanPaying(false)
      }
    },
    [account, showToast],
  )

  // What this balance is already promised to. Every goal is passed in, not
  // just this account's: a higher-ranked goal can drain the balance before the
  // ones shown here see any of it, so allocating from a filtered set would
  // overstate them. See features/goals/lib/goals.ts.
  //
  // Above the early returns with the rest of the hooks, and guarded inside the
  // callback like its neighbours - a useMemo below them runs on the loaded
  // render but not the loading one, which is a changed hook count and a hard
  // React error rather than a glitch.
  const goalSplit = useMemo(() => {
    if (!account || account.type === 'credit') return null
    const alloc = allocateGoals({ goals: goals ?? [], accounts: accounts ?? [], base: baseCurrency, rates })
    return alloc.byAccount[account.name] ?? null
  }, [goals, accounts, account, baseCurrency, rates])

  // Still loading, or gone. Deleting from the edit sheet lands here, and so
  // does a stale link, so this has to be a real state rather than a crash.
  if (!accounts) {
    return <div className="pt-safe-header px-5" />
  }
  if (!account) {
    return (
      <div className="pt-safe-header px-5">
        <IconButton label="Back to accounts" className="subpage-back -ml-1" onClick={back}>
          <IconChevronLeft />
        </IconButton>
        <EmptyState
          art="notFound"
          title="Account not found"
          body="It may have been deleted."
          action={
            <Button variant="tint" size="sm" className="px-4" onClick={back}>
              Back to accounts
            </Button>
          }
        />
      </div>
    )
  }

  const brand = accountBrand(account)
  const limit = account.creditLimit ?? 0
  const usedPct = isCredit && limit > 0 ? Math.min((totalUsed / limit) * 100, 100) : 0
  const children = (accounts ?? []).filter(a => a.parentName === account.name)
  const isParent = children.length > 0
  const isChild = !!account.parentName
  const trendColor = isOwed ? MONEY_OUT : brand.from

  // An account named after its own type - "Cash" - would otherwise label
  // itself twice on the card face. Declared after isChild, which it reads.
  const typeLabel = isInvestment
    ? (INVESTMENT_KIND_LABEL[String(account.kind)] ?? TYPE_LABEL.investment)
    : TYPE_LABEL[account.type]
  const cardSubtitle = isChild
    ? `Part of ${account.parentName}`
    : typeLabel && typeLabel.toLowerCase() !== (account.name ?? '').trim().toLowerCase()
      ? typeLabel
      : null

  return (
    <div className="pb-10">
      {/* ── Header: back, centred title, edit, pinned (shared/components/PageHeader.tsx) ── */}
      <PageHeader
        title={account.name}
        backLabel="Back to accounts"
        onBack={back}
        action={
          <>
            {account.qrImage && (
              <IconButton label="Show payment QR" onClick={() => setQrVisible(true)}>
                <IconQr />
              </IconButton>
            )}
            {/* A page now, not a sheet - the form outgrew one, and it opens on
                the card rather than on a text field. The sheet below stays
                mounted, because adding a sub-account from here is a short
                create and belongs in one. */}
            <Button
              variant="tint"
              size="xs"
              className="shrink-0 px-4"
              onClick={() => navigate(`/accounts/${account.id}/edit`)}
            >
              Edit
            </Button>
          </>
        }
      />

      <AccountDetailHero
        isInvestment={isInvestment}
        isLoan={isLoan}
        account={account}
        typeLabel={typeLabel}
        isCredit={isCredit}
        isOwed={isOwed}
        totalUsed={totalUsed}
        acctFmt={acctFmt}
        creditData={creditData}
        limit={limit}
        usedPct={usedPct}
        invStatus={invStatus}
        setValueOpen={setValueOpen}
        navigate={navigate}
        loanInfo={loanInfo}
      />

      <AccountDetailLate
        isCredit={isCredit}
        lateInfo={lateInfo}
        acctFmt={acctFmt}
        creditData={creditData}
        logFinanceCharge={logFinanceCharge}
        loggingCharge={loggingCharge}
      />

      <AccountDetailCard
        isInvestment={isInvestment}
        isLoan={isLoan}
        brand={brand}
        account={account}
        cardSubtitle={cardSubtitle}
      />

      <AccountDetailTrend
        range={range}
        trend={trend}
        isOwed={isOwed}
        account={account}
        trendColor={trendColor}
        isInvestment={isInvestment}
        setTrendRange={setTrendRange}
      />

      <AccountDetailEarmarks goalSplit={goalSplit} acctFmt={acctFmt} />

      <AccountDetailBody
        isCredit={isCredit}
        creditData={creditData}
        account={account}
        statements={statements}
        acctFmt={acctFmt}
        setPayOpen={setPayOpen}
        setSelectedTx={setSelectedTx}
        catMap={catMap}
        isParent={isParent}
        children={children}
        navigate={navigate}
        setFormPrefill={setFormPrefill}
        setFormOpen={setFormOpen}
        acctTxs={acctTxs}
        txsWithRunning={txsWithRunning}
        isLoan={isLoan}
        loanInfo={loanInfo}
        setLoanPayOpen={setLoanPayOpen}
        isInvestment={isInvestment}
      />

      <AccountFormSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setFormPrefill(null)
        }}
        account={formPrefill ? null : account}
        prefill={formPrefill}
      />

      <QrViewerModal
        open={qrVisible}
        onClose={() => setQrVisible(false)}
        qrImage={account.qrImage}
        accountName={account.name}
      />

      <CardPaymentSheet
        open={payOpen}
        onClose={() => setPayOpen(false)}
        card={account}
        accounts={accounts ?? []}
        status={creditData}
        saving={paying}
        onPay={handlePay}
      />

      <OverdrawWarningSheet
        open={!!payOverdraw}
        onClose={() => setPayOverdraw(null)}
        onSaveAnyway={() => {
          const p = payOverdraw
          setPayOverdraw(null)
          if (p) handlePay({ amount: p.amount, from: p.from, sourceAmount: p.sourceAmount, force: true })
        }}
        accountName={payOverdraw?.accountName}
        balance={payOverdraw?.balance}
        amount={payOverdraw?.shortAmount}
      />

      {isInvestment && (
        <UpdateValueSheet
          open={valueOpen}
          onClose={() => setValueOpen(false)}
          account={account}
          status={invStatus}
          saving={valueSaving}
          onSave={saveValue}
        />
      )}

      {isLoan && (
        <LoanPaySheet
          open={loanPayOpen}
          onClose={() => setLoanPayOpen(false)}
          loan={account}
          accounts={accounts ?? []}
          status={loanInfo}
          saving={loanPaying}
          onPay={handleLoanPay}
        />
      )}

      <TxDetailSheet
        /* Editing opens the form that created it, not five rows in a
           panel. See features/transactions/components/TxDetailSheet.tsx onEdit. */
        onEdit={(t: { id?: number }) => editTransaction(navigate, t, () => setSelectedTx(null))}

        open={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        transaction={selectedTx}
        accounts={accounts ?? []}
        categories={categories ?? []}
      />
    </div>
  )
}
