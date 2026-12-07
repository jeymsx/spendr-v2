import { useState, useRef, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

import db, { UNSYNCED } from '@/db/db'
import { applyBalanceEffect, checkOverdraw, saveTemplate, syncTransferFee, updateTransaction } from '@/db/txHelpers'
import AccountPickerSheet from '@/features/accounts/components/AccountPickerSheet'
import AccountSelectRow from '@/features/accounts/components/AccountSelectRow'
import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { useQuickPrefill } from '@/features/logging/hooks/useQuickPrefill'
import { feeOf } from '@/features/transactions/lib/transferFee'
import { estimateConversion } from '@/features/transactions/lib/transferLegs'
import ConversionChip from '@/shared/components/ConversionChip'
import DiscardSheet from '@/shared/components/DiscardSheet'
import { IconCalendar, IconChevronLeft, IconTemplate, IconWarning, IconArrowDown } from '@/shared/components/Icons'
import { useBack } from '@/shared/hooks/useBack'
import { useLeaveGuard } from '@/shared/hooks/useBackGuard'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import useRates from '@/shared/hooks/useRates'
import { fmt, baseSymbol, baseDecimals, zeroAmount } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler, numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { homeAfterSave } from '@/shared/lib/navTrail'
import { isoToDateInput, dateInputToIso } from '@/shared/lib/txDate'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import { useToast } from '@/shared/providers/ToastContext'
import AmountInput from '@/shared/ui/AmountInput'
import Button from '@/shared/ui/Button'
import DateInput from '@/shared/ui/DateInput'
import Divider from '@/shared/ui/Divider'
import { fieldFrame } from '@/shared/ui/Field'
import IconButton from '@/shared/ui/IconButton'
import PinnedTop from '@/shared/ui/PinnedTop'
import SectionLabel from '@/shared/ui/SectionLabel'

import DupWarningSheet from './DupWarningSheet'
import OverdrawWarningSheet from './OverdrawWarningSheet'
import TemplatePickerSheet from './TemplatePickerSheet'
import TxConfirmSheet from './TxConfirmSheet'

import type { Account, Template, Transaction } from '@/types'

// ── Helpers ────────────────────────────────────────────────────────────────────

function localDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** "57.5", "0.01724" - four significant figures, no trailing zeros. */
function fmtRate(r: number) {
  if (!Number.isFinite(r) || r <= 0) return ''
  return Number(r.toPrecision(4)).toLocaleString('en-US', { maximumFractionDigits: 6 })
}

// ── Icons ──────────────────────────────────────────────────────────────────────

export interface TransferProps {
  onCancel?: () => void
  onSaved?: () => void
  /** The transfer being edited; none to add one. */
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
export default function Transfer({ onCancel, onSaved, editTx = null }: TransferProps = {}) {
  const isEdit = !!editTx
  const navigate = useNavigate()
  const back = useBack()
  const { showToast } = useToast()

  const [amountStr, setAmountStr] = useState('0')
  const [feeStr, setFeeStr] = useState('0')
  const [date, setDate] = useState(() => {
    const n = new Date()
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
  })
  const [fromAccount, setFromAccount] = useState<Account | null>(null)
  const [toAccount, setToAccount] = useState<Account | null>(null)
  const [fromError, setFromError] = useState(false)
  const [toError, setToError] = useState(false)
  const [showFromSheet, setShowFromSheet] = useState(false)
  const [showToSheet, setShowToSheet] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dupWarning, setDupWarning] = useState(false)
  const [overdraw, setOverdraw] = useState<{ accountName: string; balance: number; amount: number } | null>(null)
  /* What arrived, when the two accounts hold different currencies. Follows
     today's estimate until it is typed into, and from then on is whatever
     was typed - see features/transactions/lib/transferLegs.ts for why the typed figure wins. */
  const [receivedStr, setReceivedStr] = useState('')
  const [receivedTouched, setReceivedTouched] = useState(false)

  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], [])
  /* Quick log hands its parse over as router state; this fills the form once
     the accounts have loaded, so the names it matched can be resolved. */
  useQuickPrefill({
    accounts,
    categories: [],
    /* REPLACES the form rather than merging into it - see AddExpense. It
       matters most here: a stale `from` account inherited from the previous
       transfer moves real money out of the wrong place. */
    apply: p => {
      setAmountStr(p.amount != null ? numToMoneyStr(p.amount) : '0')
      setFromAccount(p.fromAccount ?? null)
      setToAccount(p.toAccount ?? null)
      if (p.date) setDate(p.date)
      // "500 from gcash to maya, 18 tf" - the fee is the second half of how
      // people actually say a transfer, so it should not need a second visit.
      // Back to zero when this line does not mention one, or the last
      // transfer's fee rides along on a transfer that had none.
      setFeeStr(p.fee != null ? numToMoneyStr(p.fee) : '0')
      setFromError(false)
      setToError(false)
    },
  })

  const skipConfirmMeta = useLiveQuery(() => db.meta.get('skipConfirm'), [], null)
  const skipConfirm = skipConfirmMeta?.value ?? false

  const amountInputRef = useRef<HTMLInputElement>(null)
  const amount = parseMoney(amountStr)
  const fee = parseMoney(feeStr)

  /* Two currencies, two figures. What LEAVES is `amount`, in the source's
     currency, as it always was; what ARRIVES is asked for separately, because
     it is the bank's rate and not ours. Offered as today's estimate so the
     common case is still one number to type. */
  const base = useBaseCurrency()
  const { table: rates } = useRates()
  const fromCur = String(fromAccount?.currency || base).toUpperCase()
  const toCur = String(toAccount?.currency || base).toUpperCase()
  const crosses = !!fromAccount && !!toAccount && fromCur !== toCur
  const estimate = crosses ? estimateConversion(amount, fromCur, toCur, rates) : null
  const receivedShown = !crosses
    ? ''
    : receivedTouched
      ? receivedStr
      : estimate != null && estimate > 0
        ? numToMoneyStr(estimate)
        : ''
  const received = crosses ? parseMoney(receivedShown) : amount
  /** Fields for the row: the received leg, or explicitly none. */
  const receivedFields = crosses ? { toAmount: received, toCurrency: toCur } : { toAmount: null, toCurrency: null }

  // Net outstanding on the destination credit card, matching what Accounts and
  // Dashboard show. This previously subtracted every payment ever made to the
  // card, so after a few months of use it always read zero and the overpay
  // warning fired on every payment.
  const creditOutstanding = useMemo(() => {
    if (!toAccount || toAccount.type !== 'credit') return null
    return getCreditStatus(toAccount, transactions ?? []).currentBalance
  }, [toAccount, transactions])

  // What reaches the card, in the card's currency - which is `amount` unless
  // the money is coming from an account in another one.
  const overpayWarning =
    toAccount?.type === 'credit' && creditOutstanding !== null && received > 0 && received > creditOutstanding

  useEffect(() => {
    const t = setTimeout(() => amountInputRef.current?.focus(), 80)
    return () => clearTimeout(t)
  }, [])

  const handleAmountChange = moneyChangeHandler(setAmountStr, baseDecimals(fromCur))
  const handleFeeChange = moneyChangeHandler(setFeeStr, baseDecimals(fromCur))
  const handleReceivedChange = moneyChangeHandler((v: string) => {
    setReceivedStr(v)
    setReceivedTouched(true)
  }, baseDecimals(toCur))

  /* Filling the form from the transfer being edited. Waits for the accounts,
     guarded by a ref - see AddExpense for why both. */
  const hydrated = useRef(false)
  useEffect(() => {
    if (!isEdit || hydrated.current) return
    // Defaults to [], so it is there from the first render.
    if (!accounts!.length) return
    hydrated.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAmountStr(numToMoneyStr(Math.abs(editTx!.amount ?? 0)))
    if (editTx!.date) setDate(isoToDateInput(editTx!.date))
    setFromAccount(accounts!.find(a => a.name === editTx!.fromAccount) ?? null)
    setToAccount(accounts!.find(a => a.name === editTx!.toAccount) ?? null)
    /* A stored received leg is a real figure and is shown as typed. A
       cross-currency transfer saved before there was one is left to the
       estimate, with the note below saying why the number is new. */
    if (editTx!.toAmount != null) {
      setReceivedStr(numToMoneyStr(editTx!.toAmount))
      setReceivedTouched(true)
    }
  }, [isEdit, editTx, accounts])

  /* The fee this transfer was saved with, found by the old moment and the
     old account, so it is known before either changes (features/transactions/lib/transferFee.ts).
     Filled into the fee field once the rows have loaded. */
  const editFee = useMemo(() => (isEdit ? feeOf(editTx, transactions) : null), [isEdit, editTx, transactions])
  const feeHydrated = useRef(false)
  useEffect(() => {
    if (!isEdit || feeHydrated.current || !transactions!.length) return
    feeHydrated.current = true
    setFeeStr(editFee ? numToMoneyStr(editFee.amount ?? 0) : '0')
  }, [isEdit, editFee, transactions])

  // Whether leaving would lose something - see AddExpense.
  const dirty = isEdit
    ? !!fromAccount &&
      !!toAccount &&
      (amount !== Math.abs(editTx!.amount ?? 0) ||
        fee !== (editFee?.amount ?? 0) ||
        fromAccount.name !== editTx!.fromAccount ||
        toAccount.name !== editTx!.toAccount ||
        date !== isoToDateInput(editTx!.date))
    : amount > 0 || fee > 0
  const leaveGuard = useLeaveGuard(dirty, onCancel ?? back)

  /** A transfer between currencies saved before the received leg existed. */
  const legacyCross =
    isEdit &&
    crosses &&
    editTx?.toAmount == null &&
    fromAccount?.name === editTx?.fromAccount &&
    toAccount?.name === editTx?.toAccount

  async function onConfirmPress() {
    let err = false
    if (!fromAccount) {
      setFromError(true)
      err = true
    }
    if (!toAccount) {
      setToError(true)
      err = true
    }
    /* A date after today. The field's max stops the picker, not a date
       typed into it on a computer - and a future row moved the balance at
       once while the lists, which hide what has not happened yet, never
       showed it. A row being edited that was already ahead keeps its date. */
    if (
      date > localDateStr(new Date()) &&
      !(isEdit && String(editTx?.date ?? '').slice(0, 10) > localDateStr(new Date()))
    ) {
      showToast('Pick today or an earlier date', 'error')
      err = true
    }
    if (err) return
    /* On an edit the old transfer is already in both balances, so only the
       DIFFERENCE is being taken out - unless the money is now leaving a
       different account, which is charged the whole thing. */
    const oldFee = editFee?.amount ?? 0
    const draw = !isEdit
      ? amount + fee
      : fromAccount!.name === editTx!.fromAccount
        ? amount - (editTx!.amount ?? 0) + fee - oldFee
        : amount + fee
    // The fee leaves the same account, so it counts toward the overdraw.
    const over = draw > 0 ? await checkOverdraw(fromAccount!.name, draw) : null
    if (over) {
      setOverdraw({ accountName: over.name, balance: over.balance ?? 0, amount: draw })
      return
    }
    return continueAfterBalanceCheck()
  }

  async function continueAfterBalanceCheck() {
    /* No duplicate check and no confirm on an edit - the row it would flag is
       itself, and the form IS the review. */
    if (isEdit) {
      handleSave()
      return
    }
    const [y, m, d] = date.split('-').map(Number)
    const dayStart = new Date(y, m - 1, d, 0, 0, 0, 0)
    const dayEnd = new Date(y, m - 1, d, 23, 59, 59, 999)
    const sameDayTxs = await db.transactions
      .where('date')
      .between(dayStart.toISOString(), dayEnd.toISOString(), true, true)
      .toArray()
    const isDup = sameDayTxs.some(
      tx =>
        tx.type === 'transfer' &&
        tx.amount === amount &&
        tx.fromAccount === fromAccount!.name &&
        tx.toAccount === toAccount!.name,
    )
    if (isDup) {
      setDupWarning(true)
      return
    }
    if (skipConfirm) {
      handleSave()
      return
    }
    setShowConfirm(true)
  }

  /* templateData, which this used to ignore: the confirmation sheet offered
     "Save as template" on every transfer while handleSave took no argument,
     so the toggle wrote nothing at all. Both skipConfirm paths call this with
     no argument, which is the same as declining. */
  async function handleSave(templateData?: Template | null) {
    setSaving(true)
    try {
      /* An edit moves the transfer, and its fee with it: to the account the
         money now leaves, at the figure in the fee field - added, changed or
         taken away (db/txHelpers.ts syncTransferFee). */
      if (isEdit) {
        const patch = {
          amount,
          ...receivedFields,
          fromAccount: fromAccount!.name,
          toAccount: toAccount!.name,
          // Never null here: the row has a date, and the field always holds one.
          date: dateInputToIso(date, editTx!.date) as string,
        }
        await updateTransaction(editTx!, patch)
        await syncTransferFee(editFee, { ...editTx!, ...patch }, fee)
        showToast('Transfer updated')
        leaveGuard.leave(() => {
          if (onSaved) onSaved()
          else back()
        })
        return
      }

      const now = new Date()
      const [y, m, d] = date.split('-').map(Number)
      const txDate = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds())
      const dateISO = txDate.toISOString()
      const updISO = now.toISOString()

      await db.transaction('rw', [db.transactions, db.accounts, db.balances, db.categories], async () => {
        // Ensure 'Transfer Fee' category exists atomically with the transfer
        if (fee > 0) {
          const existing = await db.categories.where('name').equals('Transfer Fee').first()
          if (!existing) {
            // design-ok: the colour stored on the category, as db/tx/edits.ts seeds it; data, not a meaning.
            await db.categories.add({ name: 'Transfer Fee', icon: '💸', color: '#f59e0b', type: 'expense', budget: 0 })
          }
        }
        const leg = crosses ? { toAmount: received, toCurrency: toCur } : {}
        await db.transactions.add({
          txId: crypto.randomUUID(),
          type: 'transfer',
          amount,
          ...leg,
          fromAccount: fromAccount!.name,
          toAccount: toAccount!.name,
          date: dateISO,
          synced: UNSYNCED,
          updatedAt: updISO,
        })
        await applyBalanceEffect({
          type: 'transfer',
          amount,
          ...leg,
          fromAccount: fromAccount!.name,
          toAccount: toAccount!.name,
        })

        if (fee > 0) {
          await db.transactions.add({
            txId: crypto.randomUUID(),
            type: 'expense',
            amount: fee,
            description: `Transfer fee · ${fromAccount!.name} → ${toAccount!.name}`,
            category: 'Transfer Fee',
            account: fromAccount!.name,
            date: dateISO,
            synced: UNSYNCED,
            updatedAt: updISO,
          })
          await applyBalanceEffect({ type: 'expense', amount: fee, account: fromAccount!.name })
        }
      })
      if (templateData) await saveTemplate(templateData)
      showToast('Transfer saved')
      // Home in place of the form, so back does not reopen it (AddExpense).
      leaveGuard.leave(() => {
        if (onSaved) onSaved()
        else homeAfterSave(navigate)
      })
    } catch (e) {
      console.error('[Transfer] save failed:', e)
      showToast('Failed to save transfer', 'error')
      setSaving(false)
    }
  }

  function applyTemplate(tpl: Template) {
    if (tpl.amount) setAmountStr(numToMoneyStr(tpl.amount))
    const from = (accounts ?? []).find(a => a.name === tpl.fromAccount)
    const to = (accounts ?? []).find(a => a.name === tpl.toAccount)
    if (from) {
      setFromAccount(from)
      setFromError(false)
    }
    if (to) {
      setToAccount(to)
      setToError(false)
    }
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
            {isEdit ? 'Edit transfer' : 'Transfer'}
          </h1>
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
          currency={fromAccount?.currency}
          placeholder={zeroAmount(fromCur)}
          label="Amount"
        />
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 tracking-wide">Amount</p>
        {/* What that is in the ledger's currency, and the rate it used.
            Renders nothing at all unless this account is held in another
            currency, which is every account for most people. */}
        <ConversionChip amount={parseMoney(amountStr)} currency={fromAccount?.currency} className="mt-3" />
      </div>

      {/* ── Form fields ── */}
      <div className="px-4 flex flex-col gap-4">
        {/* No From and To headings.

            The rows say "Select source" and "Select destination" until they
            are filled, and after that the arrow between them says which way
            the money goes - a label above each one was the third time the
            screen made the same point. Dropping them also lets the arrow sit
            CENTRED between the two rows: the heading above To was 25px of
            one-sided weight, so the divider was never in the middle of the
            gap it divided.

            aria-label carries the role for anyone who cannot see the arrow. */}
        <AccountSelectRow
          account={fromAccount}
          error={fromError}
          emptyText="Select source"
          ariaLabel="Transfer from"
          onClick={() => {
            setFromError(false)
            setShowFromSheet(true)
          }}
        />

        {/* Arrow connector. No negative margin now - the parent's gap-4 is
            the same above and below, which is the whole point. */}
        <div className="flex items-center gap-3 px-1">
          <Divider className="flex-1" />
          <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/[0.07] flex items-center justify-center text-slate-400 dark:text-slate-500">
            <IconArrowDown />
          </div>
          <Divider className="flex-1" />
        </div>

        <AccountSelectRow
          account={toAccount}
          error={toError}
          emptyText="Select destination"
          ariaLabel="Transfer to"
          onClick={() => {
            setToError(false)
            setShowToSheet(true)
          }}
        />

        {/* same-account warning */}
        {fromAccount && toAccount && fromAccount.id === toAccount.id && (
          <p className="text-xs text-amber-600 dark:text-amber-400 text-center px-2 -mt-2">
            From and To accounts must be different.
          </p>
        )}

        {/* What arrived, when the money changes currency on the way.

            Only here, between the two accounts it depends on, and only when
            they differ - which for most ledgers is never, so the form they
            know is unchanged. */}
        {crosses && (
          <div>
            <SectionLabel>{toAccount!.name} receives</SectionLabel>
            <div className={fieldFrame()}>
              <span className="text-slate-400 dark:text-slate-500 text-sm shrink-0">{baseSymbol(toCur)}</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder={zeroAmount(toCur)}
                aria-label={`Amount ${toAccount!.name} receives`}
                value={receivedShown === '0' ? '' : receivedShown}
                onChange={handleReceivedChange}
                className="flex-1 bg-transparent text-sm text-slate-800 dark:text-white
                  placeholder-slate-400 dark:placeholder-slate-500 outline-none min-w-0 tabular-nums"
              />
              <span className="text-11 text-slate-400 dark:text-slate-500 shrink-0 font-medium">{toCur}</span>
            </div>
            <p className="text-11 text-slate-500 dark:text-slate-400 mt-1.5 px-1 leading-snug">
              {receivedTouched && amount > 0 && received > 0
                ? `Your rate: 1 ${fromCur} = ${fmtRate(received / amount)} ${toCur}`
                : estimate != null
                  ? "At today's rate. Change it to what actually arrived."
                  : 'No exchange rate yet. Enter what arrived.'}
            </p>
            {legacyCross && (
              <p className="text-11 text-amber-600 dark:text-amber-400 mt-1.5 px-1 leading-snug">
                This transfer was saved before Spendr asked what arrived, so {toAccount!.name}
                {' was credited '}
                {fmt(editTx!.amount ?? 0, toCur)}. Check the figure above and save to put its balance right.
              </p>
            )}
          </div>
        )}

        {/* credit card overpayment warning */}
        {overpayWarning && (
          <div className="px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-500/[0.08] border border-amber-200 dark:border-amber-500/20 -mt-1">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              <IconWarning size={13} className="inline-block mr-1 -mt-px" /> Payment exceeds outstanding balance
            </p>
            <p className="text-xs text-amber-600 dark:text-amber-500 mt-0.5">
              {fmt(creditOutstanding, toCur)} is currently owed on {toAccount!.name}
              {'.'} {'Paying '}
              {fmt(received, toCur)} will overpay by {fmt(received - creditOutstanding!, toCur)}. The excess won't
              increase available credit beyond the card limit.
            </p>
          </div>
        )}

        {/* Transfer fee. Its own expense row, but it belongs to the transfer:
            on an edit it shows what was charged, and saving moves, changes or
            removes it with the transfer. */}
        <div>
          <SectionLabel>
            Transfer fee <span className="font-normal text-slate-400 dark:text-slate-600">(optional)</span>
          </SectionLabel>
          <div className={fieldFrame()}>
            <span className="text-slate-400 dark:text-slate-500 text-sm shrink-0">
              {baseSymbol(fromAccount?.currency)}
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder={zeroAmount(fromCur)}
              value={feeStr === '0' ? '' : feeStr}
              onChange={handleFeeChange}
              className="flex-1 bg-transparent text-sm text-slate-800 dark:text-white
                placeholder-slate-400 dark:placeholder-slate-500 outline-none min-w-0 tabular-nums"
            />
            {fee > 0 && (
              <span className="text-11 text-amber-600 dark:text-amber-400 shrink-0 font-medium">
                Charged as expense
              </span>
            )}
          </div>
        </div>

        {/* Date — last */}
        <div>
          <SectionLabel>Date</SectionLabel>
          <div className={fieldFrame()}>
            <span className="text-slate-400 dark:text-slate-500 shrink-0">
              <IconCalendar />
            </span>
            <DateInput
              aria-label="Date"
              value={date}
              max={localDateStr(new Date())}
              onChange={(e: { target: { value: string } }) => e.target.value && setDate(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-sm font-medium text-slate-800 dark:text-white outline-none"
            />
          </div>
        </div>
      </div>

      <div className="px-4 pt-5">
        <Button
          size="lg"
          block
          onClick={onConfirmPress}
          disabled={
            saving ||
            amount <= 0 ||
            !fromAccount ||
            !toAccount ||
            fromAccount?.id === toAccount?.id ||
            (crosses && !(received > 0))
          }
        >
          {isEdit ? (saving ? 'Saving…' : 'Save changes') : 'Review transfer'}
        </Button>
      </div>

      {/* ── Sheets ── */}
      <AccountPickerSheet
        open={showFromSheet}
        onClose={() => setShowFromSheet(false)}
        accounts={accounts ?? []}
        selected={fromAccount}
        onSelect={(acct: Account) => {
          setFromAccount(acct)
          setFromError(false)
          setReceivedTouched(false)
        }}
        exclude={toAccount ? [toAccount.id] : []}
      />
      <AccountPickerSheet
        open={showToSheet}
        onClose={() => setShowToSheet(false)}
        accounts={accounts ?? []}
        selected={toAccount}
        onSelect={(acct: Account) => {
          setToAccount(acct)
          setToError(false)
          setReceivedTouched(false)
        }}
        exclude={fromAccount ? [fromAccount.id] : []}
      />
      <TxConfirmSheet
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleSave}
        saving={saving}
        type="transfer"
        amount={amount}
        fee={fee}
        fromAccount={fromAccount}
        toAccount={toAccount}
        received={crosses ? { amount: received, currency: toCur } : null}
        onSaveTemplate={() => {}}
      />
      <TemplatePickerSheet
        open={showTemplates}
        onClose={() => setShowTemplates(false)}
        type="transfer"
        onSelect={applyTemplate}
      />
      <OverdrawWarningSheet
        open={!!overdraw}
        onClose={() => setOverdraw(null)}
        onSaveAnyway={() => {
          setOverdraw(null)
          continueAfterBalanceCheck()
        }}
        accountName={overdraw?.accountName}
        balance={overdraw?.balance}
        amount={overdraw?.amount}
      />
      <DupWarningSheet
        open={dupWarning}
        onClose={() => setDupWarning(false)}
        onSaveAnyway={() => {
          if (skipConfirm) {
            handleSave()
          } else {
            setShowConfirm(true)
          }
        }}
        amount={amount}
        account={fromAccount}
        type="transfer"
        date={date}
      />
      {/* Before what you typed is thrown away (shared/hooks/useBackGuard.ts). */}
      <DiscardSheet open={leaveGuard.asking} onKeep={leaveGuard.keep} onDiscard={leaveGuard.discard} />
    </div>
  )
}
