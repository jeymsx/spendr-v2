import { useEffect, useMemo, useRef, useState } from 'react'

import { isLiquid } from '@/features/accounts/lib/accountMeta'
import { nextBillLeft } from '@/features/accounts/lib/creditBills'
import { payableMonths } from '@/features/accounts/lib/payFor'
import { estimateConversion } from '@/features/transactions/lib/transferLegs'
import FadeScroller from '@/shared/components/FadeScroller'
import SwipeConfirm from '@/shared/components/SwipeConfirm'
import { useAccountChoice, useOpeningAmount } from '@/shared/hooks/usePaymentDefaults'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt, baseDecimals } from '@/shared/lib/money/money'
import { parseMoney, numToMoneyStr, typedAmount } from '@/shared/lib/money/moneyInput'
import { MONEY_IN } from '@/shared/lib/tones'
import AmountHero from '@/shared/ui/AmountHero'
import AmountInput from '@/shared/ui/AmountInput'
import Chip from '@/shared/ui/Chip'
import DetailRow from '@/shared/ui/DetailRow'
import ListRow from '@/shared/ui/ListRow'
import { RAIL_TOUCH } from '@/shared/ui/Rail'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import AccountPickerSheet, { AccountChoice } from './AccountPickerSheet'
import PayForSheet, { monthDue } from './PayForSheet'

import type { CardDue } from '@/features/accounts/lib/creditBills'
import type { PaidFor } from '@/features/accounts/lib/paidFor'
import type { Account, Transaction } from '@/types'

/** What the sheet reads of a card's standing (AccountDetail's creditData). */
export interface CardPayStatus {
  stmtOutstanding?: number
  minimumDue?: number
  currentBalance?: number
  /** What the payment is due by, and whether that has passed. */
  due?: CardDue | null
  carried?: number
  nextStatementTotal?: number
  heldNext?: number
  /** What is charged and not billed yet, for the months one can pay early. */
  nextCharges?: Transaction[]
  paidFor?: Map<Partial<Transaction>, PaidFor>
}

/** A payment as the sheet hands it back: what reaches the card, from where,
 *  and what leaves the source when the two currencies differ. */
export interface CardPayment {
  amount: number
  from: Account | null
  sourceAmount: number | null
  /** The txId of the installment month it is for; null for the card's bill. */
  forTxId?: string | null
}

export interface CardPaymentSheetProps {
  open: boolean
  onClose: () => void
  card?: Account | null
  accounts?: Account[]
  status?: CardPayStatus | null
  onPay: (payment: CardPayment) => void
  saving?: boolean
}

/** The accent the app paints money leaving an account. */
const PAY_COLOR = MONEY_IN

/**
 * Paying a card, from the card's own page.
 *
 * ── Why it is not the transfer form ──
 *
 * A card payment IS a transfer, and the Bills page already opens the transfer
 * form with both ends filled in. That is right there - it is a bill in a list
 * of bills, and a list's job is to hand you off. On the card's own page the
 * hand-off is the wrong shape: you are already looking at the statement, the
 * amount and the due date, and being sent to a form that asks you to confirm
 * the two things on the screen in front of you reads as a detour.
 *
 * So this asks the two questions the page cannot answer - how much, from
 * where - and commits. Both arrive answered, so the common case is open,
 * swipe, done.
 *
 * ── The same sheet as a confirmation, because it is one ──
 *
 * The rule and the big figure are AmountHero, which is what TxConfirmSheet
 * puts above every transaction before it is written. This is that moment for
 * a payment, so it looks like it: the figure is the subject, the two rows
 * under it are the details, and the swipe is the commit.
 *
 * The difference is that the figure here is EDITABLE, because a payment is
 * the one transaction whose amount you decide at the moment of paying. So the
 * hero is an input styled as the hero rather than a rendered value - one
 * control, no second amount field competing with the one you are reading.
 *
 * ── The presets ──
 *
 * Three figures a card can want, and they are genuinely different questions:
 * the closed statement (what avoids interest), the minimum (what avoids a
 * late fee), and everything outstanding including charges since the cutoff
 * (what clears the card). Only the ones that exist and differ are offered - a
 * card whose statement equals its balance gets one chip, not three saying the
 * same number.
 */
export default function CardPaymentSheet({
  open,
  onClose,
  card,
  accounts = [],
  status,
  onPay,
  saving = false,
}: CardPaymentSheetProps) {
  /* Two currencies can be in play here and they are not the same question:
     the presets are amounts OWED on the card, and the shortfall warning is
     about the account the money would leave. A dollar card paid from a peso
     account is exactly the case that makes conflating them wrong. */

  const [pickerOpen, setPickerOpen] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)

  /* Money you hold: cash, wallets, banks, savings. A card cannot pay a card -
     the balance would move the wrong way on both ends and the statement would
     read as settled by more debt - and a loan or an investment is not money
     you can reach (the same rule LoanPaySheet pays by). Without it the sheet
     offered an investment, and pre-selected it as the "fullest account". */
  const payable = useMemo(() => accounts.filter(a => isLiquid(a) && a.name !== card?.name), [accounts, card])
  /* The fullest account to start with, not the last one used: a card payment
     is large and infrequent, and whatever covered the last one may not cover this. */
  const [from, setFrom] = useAccountChoice(open, payable)
  const [amount, setAmount] = useOpeningAmount(open, status?.stmtOutstanding || status?.currentBalance || 0)

  /* An installment month paid before it is billed comes off its own bill, so
     the sheet asks which - only on a card that has one (lib/paidFor.ts). */
  const months = useMemo(() => payableMonths(card, status), [card, status])
  const [forTxId, setForTxId] = useState<string | null>(null)
  const [payForOpen, setPayForOpen] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setForTxId(null)
  }, [open])
  const month = months.find(m => m.txId === forTxId) ?? null

  const cardCur = currencyOfAccountName(card?.name)
  const fromCur = currencyOfAccountName(from?.name)

  const presets = useMemo(() => {
    const out: Array<{ label: string; value: number }> = []
    const add = (label: string, value: number) => {
      if (value > 0 && !out.some(p => Math.abs(p.value - value) < 0.005)) {
        out.push({ label, value })
      }
    }
    add('Statement', status?.stmtOutstanding ?? 0)
    add('Minimum', status?.minimumDue ?? 0)
    /* Paying early, with the closed statement settled: the bill still to
       come, less anything already paid ahead. Full balance is that and every
       later month of a plan, which is the other way people pay early. */
    if (!((status?.stmtOutstanding ?? 0) > 0)) add('Next statement', nextBillLeft(status))
    add('Full balance', status?.currentBalance ?? 0)
    return out
  }, [status])

  const value = parseMoney(amount)
  /* What LEAVES the source, in the source's currency. The same number when
     both are in one currency; today's estimate when they are not, because
     the card is asking for pesos and the dollar account pays in dollars.
     Null when there is no rate to estimate with, and then the sheet cannot
     say what this costs, so it does not let the payment through - the
     transfer form, which asks for both figures, still can. */
  const crosses = !!from && fromCur !== cardCur
  const sourceValue = crosses ? estimateConversion(value, cardCur, fromCur) : value
  const short = from && sourceValue != null ? sourceValue - (from.balance ?? 0) : 0
  const ready = value > 0 && !!from && !saving && sourceValue != null

  /* The same rules as every other money input (typedAmount), without the
     grouping moneyChangeHandler adds, because the hero shows the raw string
     and re-inserting thousands separators mid-type moves the caret. In the
     card's places, which is what the figure is owed in. */
  const onAmount = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = typedAmount(e.target.value, baseDecimals(cardCur))
    if (v !== null) setAmount(v)
  }

  return (
    <>
      <Sheet open={open} onClose={onClose} z={120} dismissible={!saving} ariaLabel={`Pay ${card?.name ?? 'card'}`}>
        <div className="pb-1">
          <div className="text-center">
            <h3 className="text-17 font-semibold text-slate-900 dark:text-white">Pay {card?.name}</h3>
            <p
              className="mt-1 mx-auto max-w-[268px] text-13 leading-snug
              text-slate-400 dark:text-slate-500"
            >
              Not counted as spending.
            </p>
          </div>

          {/* The hero IS the input. */}
          <AmountHero color={PAY_COLOR} className="mt-5 mb-6">
            <AmountInput
              currency={cardCur}
              ref={amountRef}
              value={amount}
              onChange={onAmount}
              label="Payment amount"
              color={PAY_COLOR}
            />
          </AmountHero>

          {presets.length > 1 && (
            /* A rail, not a centred row.

               justify-center on a flex container whose content overflows
               pushes the leading items off the START edge, and there is no
               scroll position that brings them back - the first preset was
               both unreadable and unreachable. Three chips of "Label - P0,000"
               overflow any phone, so this was the normal case, not the edge.

               Left-aligned it scrolls like every other chip row here, and
               FadeScroller feathers whichever end still has chips past it -
               nothing at the end you have reached, so the row never implies
               presets that are not there. */
            <FadeScroller axis="x" style={RAIL_TOUCH} className="flex items-center gap-2 mb-5 -mx-5 px-5 pb-0.5">
              {presets.map(p => (
                <Chip
                  on={Math.abs(value - p.value) < 0.005}
                  key={p.label}
                  onClick={() => {
                    // These are the card's own figures, so the payment is for its bill again.
                    setForTxId(null)
                    setAmount(numToMoneyStr(p.value))
                  }}
                >
                  {p.label} · {fmt(p.value, cardCur)}
                </Chip>
              ))}
            </FadeScroller>
          )}

          {/* The same bare rows the confirm sheet uses: a label hard left, its
              value hard right, no card and no rules between them. */}
          <div className="flex flex-col mb-2">
            <DetailRow label="Card" value={card?.name} padded={false} isLast />
            {status?.due && !month && (
              <DetailRow
                label="Due"
                value={status.due.late ? `${status.due.date}, ${status.due.text}` : status.due.date}
                padded={false}
                isLast
              />
            )}
          </div>

          {months.length > 0 && (
            <SheetList className="mb-2">
              <ListRow
                onClick={() => setPayForOpen(true)}
                aria-label={`Paying for: ${month?.name ?? 'the card’s bill'}`}
                title={month?.name ?? 'The card’s bill'}
                cut="middle"
                sub={['Paying for', month && monthDue(month)].filter(Boolean).join(' · ')}
                opens
              />
            </SheetList>
          )}

          {payable.length === 0 ? (
            <p className="mb-5 text-12 text-amber-600 dark:text-amber-400">
              You need a cash, e-wallet, bank or savings account to pay from.
            </p>
          ) : (
            <AccountChoice acct={from} label="Paying from" onClick={() => setPickerOpen(true)} />
          )}

          {crosses &&
            value > 0 &&
            (sourceValue != null ? (
              <DetailRow
                label={`From ${from?.name}`}
                value={`≈ ${fmt(sourceValue, fromCur)}`}
                sub="At today's rate"
                padded={false}
                isLast
              />
            ) : (
              <p className="mb-2 text-11 text-amber-600 dark:text-amber-400">
                There is no {fromCur} to {cardCur} rate yet. Use Transfer to enter what left {from?.name} and what
                reached the card.
              </p>
            ))}

          {/* Said, not blocked: the app warns and lets you through everywhere
              else money moves, because the balance it knows about is not
              always the balance you have. */}
          {short > 0 && (
            <p className="mb-2 text-11 text-amber-600 dark:text-amber-400">
              This leaves {from?.name} short by {fmt(short, fromCur)}.
            </p>
          )}
          {/* Paying more than the card holds is allowed - the rest stays on it
              as a credit, counted in net worth - but it is said, because it is
              almost always a slip of a digit. */}
          {value > (status?.currentBalance ?? 0) + 0.005 && (
            <p className="mb-2 text-11 text-amber-600 dark:text-amber-400">
              {fmt(value - (status?.currentBalance ?? 0), cardCur)} more than you owe. It stays on the card as credit.
            </p>
          )}

          <div className="mt-5">
            <SwipeConfirm
              onConfirm={() =>
                onPay({
                  amount: value,
                  from,
                  sourceAmount: crosses ? sourceValue : null,
                  forTxId: month?.txId ?? null,
                })
              }
              disabled={!ready}
              busy={saving}
              label="Swipe to pay"
              confirmingLabel="Paying…"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="press press-fade active:opacity-60 w-full mt-3 py-2 text-13 font-semibold
              text-slate-500 dark:text-slate-400 disabled:opacity-40"
          >
            Cancel
          </button>
        </div>
      </Sheet>

      <AccountPickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        accounts={payable}
        selected={from}
        onSelect={setFrom}
      />

      <PayForSheet
        open={payForOpen}
        onClose={() => setPayForOpen(false)}
        months={months}
        currency={cardCur}
        selected={month?.txId ?? null}
        onSelect={m => {
          setForTxId(m?.txId ?? null)
          setAmount(numToMoneyStr(m ? m.amount : status?.stmtOutstanding || nextBillLeft(status)))
        }}
      />
    </>
  )
}
