import { useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import { payLoan } from '@/db/accountWrites'
import db from '@/db/db'
import BrandMark from '@/features/accounts/components/BrandMark'
import { BrandSquare } from '@/features/accounts/components/HoldingTile'
import LoanPaySheet from '@/features/accounts/components/LoanPaySheet'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { isLoan } from '@/features/accounts/lib/accountMeta'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'
import { creditCardBills } from '@/features/accounts/lib/creditBills'
import { loanStatus } from '@/features/accounts/lib/loans'
import {
  FREQ_ORDER, FREQ_LABEL, FREQ_SHORT,
  toMonthlyAmount, parseDateLocal, daysUntil, dueStatus, DUE_TONE,
} from '@/features/recurring/lib/recurring'
import { isIncomeRecurring } from '@/features/recurring/lib/recurringWrite'
import { IconChevronRight, IconPlus } from '@/shared/components/Icons'
import PageHeader from '@/shared/components/PageHeader'
import SegTabs from '@/shared/components/SegTabs'
import { useBack } from '@/shared/hooks/useBack'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'
import SectionLabel from '@/shared/ui/SectionLabel'
import { SkeletonHero, SkeletonStatTrio, SkeletonList } from '@/shared/ui/Skeleton'
import StatTrio from '@/shared/ui/StatTrio'

import BillMark from './BillMark'
import BillSpots from './BillSpots'

import type { CardBill } from '@/features/accounts/lib/creditBills'
import type { Account, Category, Recurring as RecurringRow } from '@/types'

/** A recurring row with its category attached, which is all a row needs of it. */
type EnrichedRecurring = RecurringRow & { _cat: Category | null, _catColor: string }

/** A loan with a payment set, and where it stands (features/accounts/lib/loans loanStatus). */
interface LoanDue {
  account: Account
  status: ReturnType<typeof loanStatus>
}

// ── Formatters ─────────────────────────────────────────────────────────────────


// ── Pieces ─────────────────────────────────────────────────────────────────────

/**
 * A heading, and optionally a figure beside it.
 *
 * `hint` is gone. It held a sentence under the heading explaining what the
 * heading meant - "Active bills falling due in the next 30 days." under
 * "Coming up" - which is prose no native list view carries. A number on the
 * right is the iOS shape for the same slot: it adds information rather than
 * restating the label.
 *
 * The heading itself is <SectionLabel>; all this adds is the row that puts a
 * figure opposite it. The gutter is px-4 rather than px-5 because
 * SectionLabel carries 4px of its own, so the words still land on the page's
 * 20px line, and the 10px under the heading is split between SectionLabel's
 * own 6px and the 4px here rather than fighting it with an mb-0.
 */
/* SectionHeading was defined here and byte-identically in the other bills
   file: a SectionLabel with a figure beside it, which is what SectionLabel's
   own `action` slot is for. Both are gone; the call sites say it directly. */

/**
 * One bill, as a row.
 *
 * A row and nothing else. This used to be a card carrying an Edit link, a
 * "Post now" pill, an active toggle and a chevron - five targets for one bill,
 * which is what made a list of three of them read as a control panel rather
 * than a list. Every verb lives on the bill's own page now: pay, pause, edit,
 * delete.
 *
 * So the row's whole job is to get you there, and what it shows is what you
 * need in order to decide whether to go: what it is, when it lands, and how
 * much. The due date leads the meta line because it is the part that changes.
 * Same shape the home screen's Upcoming rows use ("Internet / Overdue ·
 * GCash"), so a bill looks like the same object in both places.
 */
interface BillRowProps {
  rec: EnrichedRecurring
  onOpen: (rec: EnrichedRecurring) => void
  isLast: boolean
}

function BillRow({ rec, onOpen, isLast }: BillRowProps) {
  const income = isIncomeRecurring(rec)
  /* Income is not "due": a salary two days out is coming in, not owed, and
     its date carries no warning colour. */
  const due = rec.active ? dueStatus(rec.nextDate) : null
  const dim = !rec.active

  return (
    <>
      <button
        onClick={() => onOpen(rec)}
        data-web-id={`recurring-${rec.id}`}
        className="w-full flex items-center gap-3 px-4 py-4 text-left
          active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
      >
        {/* The brand's own mark when the name is one we know, the category
            tile when it is not. Both are the same 40px box, so the row does
            not reflow between a Netflix and a Meralco. */}
        <BillMark
          name={rec.name}
          cat={rec._cat}
          size={20}
          dim={dim}
          boxClass="w-10 h-10 rounded-2xl"
        />

        <span className="flex-1 min-w-0">
          <span className={`block text-14 font-semibold truncate ${
            dim ? 'text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-white'
          }`}>
            {rec.name}
          </span>
          <span className="block text-11 truncate">
            {/* Paused replaces the date rather than sitting beside it. A
                paused bill's "next" date is not going to happen, and showing
                one anyway is the kind of detail that quietly misleads. */}
            {dim ? (
              <span className="text-slate-500 dark:text-slate-400">{rec.account} · Paused</span>
            ) : (
              <>
                <span className={income ? 'text-slate-500 dark:text-slate-400' : (DUE_TONE[due?.tone as keyof typeof DUE_TONE] ?? 'text-slate-500 dark:text-slate-400')}>
                  {income && due?.tone === 'late' && due.days < 0 ? 'Not marked yet' : (due?.label ?? 'No date')}
                </span>
                {/* The account, and not the frequency. "Monthly" here
                    duplicated the /mo already sitting under the amount on
                    the right - measured, carrying both pushed this line to
                    165px in a 153px column and it rendered as "9d overdue ·
                    GCash · Mont...". Dropping the duplicate is free. */}
                <span className="text-slate-500 dark:text-slate-400">
                  {' · '}{rec.account}
                </span>
              </>
            )}
          </span>
        </span>

        <span className="shrink-0 text-right">
          <span className={`block text-14 font-semibold tabular-nums ${
            dim ? 'text-slate-400 dark:text-slate-500'
              : income ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-white'
          }`}>
            {income ? '+' : ''}{fmt(rec.amount, currencyOfAccountName(rec.account))}
          </span>
          <span className="block text-11 text-slate-400 dark:text-slate-500 mt-0.5">
            /{FREQ_SHORT[rec.frequency] ?? rec.frequency}
          </span>
        </span>

        <span className="shrink-0 text-slate-300 dark:text-slate-600">
          <IconChevronRight size={15} strokeWidth="2" />
        </span>
      </button>
      {/* Inset to the tile, not to the card: the row is led by a 40px mark,
          so a full-width rule would cut the card rather than separate two
          bills inside it. */}
      {!isLast && <Divider inset="glyph" />}
    </>
  )
}

/**
 * A credit card's statement, sitting in the list beside the real bills.
 *
 * It looks like a BillRow on purpose - this is the screen you check to answer
 * "what do I owe this month", and for most people a card statement is the
 * biggest thing on that list. What it is NOT is a recurring record: nothing
 * is stored, and the row disappears the moment the statement is settled.
 *
 * The action is Pay rather than a tap-through, and it opens the transfer form
 * with the card and the amount already in it. A statement is paid by moving
 * money, not by posting an expense - features/accounts/lib/creditBills has why that distinction
 * is the whole reason this is not a real bill.
 */
interface CardBillRowProps {
  bill: CardBill
  onPay: (bill: CardBill) => void
  onOpen?: (bill: CardBill) => void
  isLast: boolean
}

function CardBillRow({ bill, onPay, onOpen, isLast }: CardBillRowProps) {
  const brand = accountBrand(bill.account)
  const late  = bill.overdue
  const label = bill.daysUntil == null ? 'No due date'
    : late                             ? `${Math.abs(bill.daysUntil)}d overdue`
    : bill.daysUntil === 0             ? 'Due today'
    : bill.daysUntil === 1             ? 'Due tomorrow'
    : `Due in ${bill.daysUntil} days`

  return (
    <>
      {/* The row opens the card, the way every other row in the app opens the
          thing it names - a statement you cannot tap is a dead end on a page
          made of links. Pay stays its own button and stops the press
          bubbling, so the two do not fight over the same tap.

          A div with a button inside cannot itself be a button, so the row is
          a div and the tappable region is the part left of Pay. */}
      <div className="w-full flex items-center gap-3 pr-4">
        <button
          type="button"
          onClick={() => onOpen?.(bill)}
          aria-label={`Open ${bill.name}`}
          className="flex-1 min-w-0 flex items-center gap-3 px-4 py-4 text-left
            active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
        >
        {/* The card's own face, in the 40px box BillMark uses, so the row
            lines up with the bills either side of it. */}
        <span
          className="acct-card shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center text-white"
          style={{ '--card-from': brand.from, '--card-to': brand.to } as React.CSSProperties}
          data-design={normalizeDesign(bill.account.design)}
          aria-hidden="true"
        >
          <BrandMark mark={brand.mark} size={16} className="opacity-95" />
        </span>

        <span className="flex-1 min-w-0">
          <span className="block text-14 font-semibold truncate text-slate-800 dark:text-white">
            {bill.name}
          </span>
          <span className="block text-11 truncate">
            <span className={late
              ? 'text-red-500 dark:text-red-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400'}>
              {label}
            </span>
          </span>
        </span>

        {/* The minimum sits under the amount rather than beside the due date.
            Next to "8d overdue" it was the second half of a line that had to
            fit a Pay button too, and it truncated to "min ₱5…" - which is the
            one figure on this row you cannot half-read. */}
        <span className="shrink-0 text-right">
          <span className="block text-14 font-semibold tabular-nums text-slate-800 dark:text-white">
            {/* bill.account is the account row, not its name, so this lookup
                always falls back to the base currency. Kept as it was; the
                cast only says so to the compiler. */}
            {fmt(bill.amount, currencyOfAccountName(bill.account as unknown as string))}
          </span>
          <span className="block text-11 text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
            {bill.minimumDue > 0 ? `min ${fmtCompact(bill.minimumDue)}` : 'statement'}
          </span>
        </span>
        </button>

        <Button
          size="xs"
          variant="tint"
          className="shrink-0 px-3"
          onClick={(e: React.MouseEvent<HTMLButtonElement>) => { e.stopPropagation(); onPay(bill) }}
        >
          Pay
        </Button>
      </div>
      {!isLast && <Divider inset="glyph" />}
    </>
  )
}

/**
 * A loan's next payment, beside the card statements.
 *
 * Not a recurring bill, though it recurs: a bill posts its whole amount as
 * spending, and a loan payment is mostly your own money paying down what you
 * owe - only the interest is spending. So it is listed here the way a card
 * statement is, derived from the loan (features/accounts/lib/loans loanStatus) rather than
 * stored, and Pay opens the loan's own sheet, which splits it.
 *
 * The loan's logo square rather than a card face: a loan is not drawn as a
 * card anywhere (accounts/HoldingTile).
 */
interface LoanDueRowProps {
  due: LoanDue
  onPay: (due: LoanDue) => void
  onOpen?: (account: Account) => void
  isLast: boolean
}

function LoanDueRow({ due, onPay, onOpen, isLast }: LoanDueRowProps) {
  const { account, status } = due
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const days = Math.round((new Date(status.nextDue!).setHours(0, 0, 0, 0) - today.getTime()) / 864e5)
  const cur = account.currency || currencyOfAccountName(account.name)
  const next = status.nextDue!.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
  const tone = status.overdue ? 'text-red-500 dark:text-red-400 font-semibold'
    : status.paidThisCycle ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
    : 'text-slate-500 dark:text-slate-400'
  const label = status.overdue ? `${Math.abs(days)}d overdue`
    /* One word, because the column is narrow: "Paid · next Nov 20" truncated
       at 390px and "Paid · Nov 20" at 360. The next date is a tap away, and
       in the row's label for a screen reader. */
    : status.paidThisCycle ? 'Paid'
    : days === 0 ? 'Due today'
    : days === 1 ? 'Due tomorrow'
    : `Due in ${days} days`

  return (
    <>
      <div className="w-full flex items-center gap-3 pr-4">
        <button
          type="button"
          onClick={() => onOpen?.(account)}
          aria-label={`Open ${account.name}${status.paidThisCycle ? `, paid, next due ${next}` : ''}`}
          className="flex-1 min-w-0 flex items-center gap-3 px-4 py-4 text-left
            active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
        >
          <BrandSquare acct={account} size={40} className="rounded-2xl" />

          <span className="flex-1 min-w-0">
            <span className="block text-14 font-semibold truncate text-slate-800 dark:text-white">
              {account.name}
            </span>
            <span className={`block text-11 truncate ${tone}`}>{label}</span>
          </span>

          {/* The interest under the amount, where a card puts its minimum:
              the one part of the payment that is spending. */}
          <span className="shrink-0 text-right">
            <span className="block text-14 font-semibold tabular-nums text-slate-800 dark:text-white">
              {fmt(status.next!.amount, cur)}
            </span>
            <span className="block text-11 text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
              {status.next!.interest > 0.005 ? `${fmtCompact(status.next!.interest, cur)} interest` : 'no interest'}
            </span>
          </span>
        </button>

        <Button
          size="xs"
          variant="tint"
          className="shrink-0 px-3"
          onClick={(e: React.MouseEvent<HTMLButtonElement>) => { e.stopPropagation(); onPay(due) }}
        >
          Pay
        </Button>
      </div>
      {!isLast && <Divider inset="glyph" />}
    </>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function Recurring() {
  const navigate = useNavigate()
  const back = useBack()
  const [tab,      setTab]      = useState<string>('upcoming')

  const allRec     = useLiveQuery(() => db.recurring.toArray(),  [], undefined)
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  /* For the card statements below. Unfiltered on purpose: the credit
     arithmetic has to see every future charge, which is the one thing
     scheduledCutoff hides from the spending screens. */
  const accounts     = useLiveQuery(() => db.accounts.toArray(),     [], [])
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], [])

  // Enrich with the category's icon and colour, which is all the row needs
  // from it.
  const enriched = useMemo(() => {
    const catMap = Object.fromEntries((categories ?? []).map(c => [c.name, c]))
    return (allRec ?? []).map((r): EnrichedRecurring => ({
      ...r,
      // The category itself, not a pre-resolved glyph: CategoryGlyph needs the
      // name to look up an icon, and a bare emoji string has thrown that away.
      _cat:      catMap[r.category as string] ?? null,
      _catColor: catMap[r.category as string]?.color ?? '#64748b',
    }))
  }, [allRec, categories])

  const active = useMemo(() => enriched.filter(r => r.active), [enriched])
  /* Bills and income side by side in the lists, but never in one total: a
     salary is not a negative bill, and adding the two would answer neither
     "what do my bills cost" nor "what comes in". */
  const activeBills = useMemo(() => active.filter(r => !isIncomeRecurring(r)), [active])
  const monthlyIncome = useMemo(
    () => active.filter(isIncomeRecurring).reduce((s, r) => s + toMonthlyAmount(r.amount, r.frequency), 0),
    [active],
  )

  /**
   * Credit card statements, as bills.
   *
   * Derived on read rather than stored - see features/accounts/lib/creditBills. They are kept
   * apart from `upcoming` rather than merged into it because everything below
   * that counts, totals or groups bills is about RECURRING records: a card
   * statement has no frequency to group by and no monthly figure to add to
   * the total, and folding it in would quietly corrupt all three.
   */
  const cardBills = useMemo(
    () => creditCardBills({ accounts: accounts ?? [], transactions: transactions ?? [] }),
    [accounts, transactions],
  )

  /* Paying a statement is a transfer, so this hands the form the card and the
     amount and lets the existing flow do the rest - including the overdraw
     check and the confirm sheet. */
  const payCard = useCallback((bill: CardBill) => {
    navigate('/transfer', {
      state: { prefill: { amount: bill.amount, toAccount: bill.name } },
    })
  }, [navigate])

  /* Loans with a payment set and something still owed, soonest first - see
     LoanDueRow. Kept apart from `upcoming` for the reason card statements
     are: no frequency to group by, and no place in the bills total. */
  const loanDues = useMemo(
    (): LoanDue[] => (accounts ?? [])
      .filter(isLoan)
      .map(a => ({ account: a, status: loanStatus(a, transactions ?? []) }))
      .filter(l => l.status.owed > 0.005 && l.status.next && l.status.nextDue)
      .sort((x, y) => x.status.nextDue!.getTime() - y.status.nextDue!.getTime()),
    [accounts, transactions],
  )
  const { showToast } = useToast()
  /* Which loan the sheet is for outlives the sheet being open, so it still
     has its loan while it animates away. */
  const [payingLoanId, setPayingLoanId] = useState<number | null | undefined>(null)
  const [loanPayOpen, setLoanPayOpen] = useState(false)
  const [loanSaving, setLoanSaving] = useState(false)
  const payingDue = loanDues.find(l => l.account.id === payingLoanId) ?? null
  const handleLoanPay = useCallback(async ({ amount, from }: { amount: number, from: Account | null }) => {
    const loan = payingDue?.account
    if (!loan || !from || !(amount > 0)) return
    setLoanSaving(true)
    try {
      const { interest } = await payLoan({ loan, from: from.name, amount, dateIso: new Date().toISOString() })
      setLoanPayOpen(false)
      showToast(interest > 0.005
        ? `Paid ${fmt(amount, loan.currency)}, ${fmt(interest, loan.currency)} of it interest`
        : `Paid ${fmt(amount, loan.currency)} to ${loan.name}`)
    } catch (e) {
      console.error('[Recurring] loan payment failed:', e)
      showToast('Could not record the payment', 'error')
    } finally {
      setLoanSaving(false)
    }
  }, [payingDue, showToast])

  /** Active bills falling due in the next 30 days, soonest first. */
  const upcoming = useMemo(() => {
    const now   = new Date(); now.setHours(0, 0, 0, 0)
    const limit = new Date(now); limit.setDate(now.getDate() + 30)
    return active
      .filter(r => {
        const d = parseDateLocal(r.nextDate)
        return d != null && d <= limit
      })
      .sort((a, b) => (a.nextDate ?? '').localeCompare(b.nextDate ?? ''))
  }, [active])

  /**
   * The three figures under the total.
   *
   * "Due now" is the same definition the home screen's badge uses - date
   * arrived, not yet posted - because two screens disagreeing about what needs
   * attention is worse than either number being slightly off.
   */
  const stats = useMemo(() => {
    const dueNow  = activeBills.filter(r => (daysUntil(r.nextDate) ?? 99) <= 0).length
    const thisWeek = activeBills.filter(r => {
      const n = daysUntil(r.nextDate)
      return n != null && n > 0 && n <= 7
    }).length
    return { dueNow, thisWeek, paused: enriched.length - active.length }
  }, [activeBills, active, enriched])

  const totalMonthly = useMemo(
    () => activeBills.reduce((s, r) => s + toMonthlyAmount(r.amount, r.frequency), 0),
    [activeBills],
  )

  /** The All tab, grouped by how often each bill repeats. */
  const groups = useMemo(() =>
    FREQ_ORDER
      .map(freq => ({
        freq,
        label: FREQ_LABEL[freq],
        items: enriched
          .filter(r => r.frequency === freq)
          // Paused sink to the bottom of their own group rather than being
          // hidden: they are still bills you own, just not running.
          .sort((a, b) =>
            (a.active === b.active ? 0 : a.active ? -1 : 1) ||
            (a.nextDate ?? '').localeCompare(b.nextDate ?? '')),
      }))
      .filter(g => g.items.length > 0),
    [enriched],
  )

  const openDetail = useCallback((rec: EnrichedRecurring) => navigate(`/recurring/${rec.id}`), [navigate])

  const loading = allRec === undefined

  /* What you owe that is not a recurring record: card statements and loan
     payments. Its own piece because it shows with no bills at all too - a
     ledger with a card or a loan and nothing on Recurring still has these
     to pay, and the empty state used to hide them. */
  const dueSections = (
    <>
      {/* Statements first. A card bill is usually the largest single
          thing owed in a month, and it is the one with a late fee
          attached to missing it. */}
      {cardBills.length > 0 && (
        <div className="px-5 mb-5">
          <SectionLabel inset="none" gap="normal">Card statements</SectionLabel>
          <Card clip>
            {cardBills.map((b, i) => (
              <CardBillRow
                key={b.id}
                bill={b}
                onPay={payCard}
                onOpen={(x) => navigate(`/accounts/${x.account.id}`)}
                isLast={i === cardBills.length - 1}
              />
            ))}
          </Card>
        </div>
      )}

      {loanDues.length > 0 && (
        <div className="px-5 mb-5">
          <SectionLabel inset="none" gap="normal">Loan payments</SectionLabel>
          <Card clip>
            {loanDues.map((l, i) => (
              <LoanDueRow
                key={l.account.id}
                due={l}
                onPay={(d) => { setPayingLoanId(d.account.id); setLoanPayOpen(true) }}
                onOpen={(a) => navigate(`/accounts/${a.id}`)}
                isLast={i === loanDues.length - 1}
              />
            ))}
          </Card>
        </div>
      )}
    </>
  )

  return (
    <div className="pb-page">
      {/* ── Header ──
          Back, centred title, accent +. Identical to Goals and AccountDetail,
          which is the point: all three are reached from a quick-action disc
          rather than the navbar, so all three need the same way out.

          Titled "Recurring" because that is what the disc you tapped says -
          a door labelled one thing opening onto a page labelled another is a
          small break you feel without being able to name. It was "Bills"
          while bills were all it held; your pay lives here too now. */}
      <PageHeader
        title="Recurring"
        onBack={back}
        action={(
          <IconButton label="Add recurring" variant="primary" onClick={() => navigate('/recurring/new')}>
            <IconPlus />
          </IconButton>
        )}
      />

      {/* The loading state is the page's own shape, not three grey
          rectangles: the hero, the stat row and the list, at the sizes
          they arrive at, so nothing below them moves when they do. */}
      {loading ? (
        <div className="px-5 mt-2 flex flex-col gap-7">
          <SkeletonHero />
          <SkeletonStatTrio />
          <SkeletonList rows={3} />
        </div>
      ) : enriched.length === 0 ? (
        <>
          <EmptyState
            art="repeat"
            title="Nothing recurring yet"
            body="Bills, subscriptions and your pay: anything that repeats."
            action={
              <Button onClick={() => navigate('/recurring/new')} className="px-5">
                Add the first one
              </Button>
            }
          />
          <BillSpots className="mt-2" transactions={transactions ?? []} recurring={allRec ?? []} categories={categories ?? []} />
          <div className="mt-2">{dueSections}</div>
        </>
      ) : (
        <>
          {/* ── The whole commitment, in one figure ──
              The same shape Goals and AccountDetail lead with: a small caps
              label, the number, and a line of context. It replaced a violet
              gradient panel with a white-on-violet frequency table in it -
              the only violet surface in the app, and a second accent nothing
              else answered to. */}
          <section className="px-5">
            <SectionLabel className="text-center">Bills a month</SectionLabel>
            <p className="mt-0.5 text-center text-38 leading-none font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {fmt(totalMonthly)}
            </p>
            <p className="mt-2 text-center text-13 text-slate-500 dark:text-slate-400 tabular-nums">
              {activeBills.length} active {activeBills.length === 1 ? 'bill' : 'bills'}
              {monthlyIncome > 0 && ` · ${fmtCompact(monthlyIncome)} income a month`}
            </p>

            {/* The tiles are gone. They were here because three small labels
                floated in open space and the top of the page read as
                unfinished - but the answer to that is the figure being large
                and first, which is what StatTrio does, and what every other
                page's stat row now does too. */}
            <StatTrio
              className="mt-5"
              items={[
                {
                  label: 'Due now',
                  value: stats.dueNow,
                  tone: stats.dueNow > 0 ? 'text-red-500 dark:text-red-400' : '',
                },
                { label: 'This week', value: stats.thisWeek },
                { label: 'Paused', value: stats.paused },
              ]}
            />
          </section>

          {/* Bills the ledger shows that are not on this list yet - nothing at all when there are none. */}
          <BillSpots className="mt-7" transactions={transactions ?? []} recurring={allRec ?? []} categories={categories ?? []} />

          {/* ── Which list ── */}
          <div className="px-5 mt-6">
            <SegTabs
              tabs={[
                { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
                { value: 'all',      label: 'All',      count: 0 },
              ]}
              value={tab}
              onChange={setTab}
            />
          </div>

          {tab === 'upcoming' ? (
            <section className="mt-5">
              {dueSections}

              <SectionLabel inset="gutter" gap="tight"
                action={<span className="text-12 tabular-nums text-slate-500 dark:text-slate-400 shrink-0">Next 30 days</span>}
              >Coming up</SectionLabel>
              <div className="px-5">
                <Card clip>
                  {upcoming.length === 0 ? (
                    <EmptyState
                      size="sm"
                      tone="good"
                      art="allClear"
                      title="All clear"
                      body="Nothing due in the next 30 days."
                    />
                  ) : (
                    upcoming.map((r, i) => (
                      <BillRow
                        key={r.id}
                        rec={r}
                        onOpen={openDetail}
                        isLast={i === upcoming.length - 1}
                      />
                    ))
                  )}
                </Card>
              </div>
            </section>
          ) : (
            <div className="mt-5 flex flex-col gap-6">
              {groups.map(({ freq, label, items }) => (
                <section key={freq}>
                  <SectionLabel
                    inset="gutter"
                    gap="tight"
                    action={<span className="text-12 tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {(() => {
                        /* The group's bills, or - for a group of nothing but
                           income, a payday on the cut-offs - what comes in. */
                        const live = items.filter(r => r.active)
                        const bills = live.filter(r => !isIncomeRecurring(r)).reduce((s, r) => s + (r.amount ?? 0), 0)
                        const inc = live.filter(isIncomeRecurring).reduce((s, r) => s + (r.amount ?? 0), 0)
                        return bills > 0 || inc <= 0 ? fmtCompact(bills) : `+${fmtCompact(inc)}`
                      })()}
                    </span>}
                  >
                    {label}
                  </SectionLabel>
                  <div className="px-5">
                    <Card clip>
                      {items.map((r, i) => (
                        <BillRow
                          key={r.id}
                          rec={r}
                          onOpen={openDetail}
                          isLast={i === items.length - 1}
                        />
                      ))}
                    </Card>
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {/* Add only. Editing an existing bill happens on its own page, which is
          also where posting, pausing and deleting live. */}

      {/* The loan's own pay sheet, the one its page opens: the interest split
          is its whole point, and a second way to pay without it would record
          the principal as spending. */}
      {payingDue && (
        <LoanPaySheet
          open={loanPayOpen}
          onClose={() => setLoanPayOpen(false)}
          loan={payingDue.account}
          accounts={accounts ?? []}
          status={payingDue.status}
          saving={loanSaving}
          onPay={handleLoanPay}
        />
      )}
    </div>
  )
}
