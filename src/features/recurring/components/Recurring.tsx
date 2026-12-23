import { AnimatePresence } from 'motion/react'
import { useState, useCallback, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import LoanPaySheet from '@/features/accounts/components/LoanPaySheet'
import { useBillMonth } from '@/features/recurring/hooks/useBillMonth'
import { useLoanPay } from '@/features/recurring/hooks/useLoanPay'
import { useRecurringLists } from '@/features/recurring/hooks/useRecurringLists'
import { dueTransfers } from '@/features/recurring/lib/transfers'
import { IconPlus } from '@/shared/components/Icons'
import PageHeader from '@/shared/components/PageHeader'
import { useBack } from '@/shared/hooks/useBack'
import { toDateInput } from '@/shared/lib/txDate'
import Button from '@/shared/ui/Button'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'
import { anchorOf } from '@/shared/ui/Menu'
import { PresenceItem } from '@/shared/ui/Presence'
import Segmented from '@/shared/ui/Segmented'
import Skeleton, { SkeletonHero, SkeletonList } from '@/shared/ui/Skeleton'

import BillSpots from './BillSpots'
import BillCalendar from './calendar/BillCalendar'
import MonthFigure from './calendar/MonthFigure'
import MonthTab from './calendar/MonthTab'
import NewRecurringMenu from './NewRecurringMenu'
import DueSections from './recurring/DueSections'
import FrequencyGroups from './recurring/FrequencyGroups'
import ToMoveCard from './recurring/ToMoveCard'
import TransferMoveSheet from './TransferMoveSheet'

import type { CardBill } from '@/features/accounts/lib/creditBills'
import type { EnrichedRecurring } from '@/features/recurring/lib/recurringList'
import type { MenuAnchor } from '@/shared/ui/Menu'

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

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function Recurring() {
  const navigate = useNavigate()
  const back = useBack()
  const [tab, setTab] = useState<string>('upcoming')
  // The + menu's button, and the edge the menu lines up with: the empty page's button is centred.
  const [addAt, setAddAt] = useState<MenuAnchor | null>(null)
  const [addFrom, setAddFrom] = useState<'end' | 'center'>('end')

  const {
    allRec,
    categories,
    accounts,
    transactions,
    enriched,
    activeBills,
    monthlyIncome,
    cardBills,
    loanDues,
    totalMonthly,
    groups,
    transfers,
  } = useRecurringLists()

  const cal = useBillMonth({ recurring: enriched, transactions: transactions ?? [], cardBills, loanDues })

  /* Transfers whose day has come. A reminder opens this page with ?move=1,
     which opens the check sheet straight away; the param is dropped once
     the sheet closes, so Back does not reopen it. */
  const toMove = useMemo(() => dueTransfers(transfers, toDateInput()), [transfers])
  const [params, setParams] = useSearchParams()
  const [moveOpen, setMoveOpen] = useState(false)
  const moving = moveOpen || (params.get('move') === '1' && toMove.length > 0)
  const closeMove = useCallback(() => {
    setMoveOpen(false)
    if (params.has('move')) setParams({}, { replace: true })
  }, [params, setParams])

  /* Everything moved or skipped while the link's sheet was up: the sheet
     closes because nothing is due, and the link goes with it, so Back or a
     reload does not reopen it the next time one falls due. */
  useEffect(() => {
    if (allRec !== undefined && toMove.length === 0 && params.has('move')) setParams({}, { replace: true })
  }, [allRec, toMove.length, params, setParams])

  /* Paying a statement is a transfer, so this hands the form the card and the
     amount and lets the existing flow do the rest - including the overdraw
     check and the confirm sheet. */
  const payCard = useCallback(
    (bill: CardBill) => {
      navigate('/transfer', {
        state: { prefill: { amount: bill.amount, toAccount: bill.name } },
      })
    },
    [navigate],
  )

  const { setPayingLoanId, loanPayOpen, setLoanPayOpen, loanSaving, payingDue, handleLoanPay } = useLoanPay(loanDues)

  const openDetail = useCallback((rec: EnrichedRecurring) => navigate(`/recurring/${rec.id}`), [navigate])

  const loading = allRec === undefined

  /* What you owe that is not a recurring record: card statements and loan
     payments (recurring/DueSections). It shows with no bills at all too. */
  const dueSections = (
    <DueSections
      cardBills={cardBills}
      loanDues={loanDues}
      onPayCard={payCard}
      onPayLoan={d => {
        setPayingLoanId(d.account.id)
        setLoanPayOpen(true)
      }}
      navigate={navigate}
    />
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
        action={
          <IconButton
            label="New recurring"
            variant="primary"
            aria-haspopup="menu"
            onClick={e => setAddAt(anchorOf(e.currentTarget))}
          >
            <IconPlus />
          </IconButton>
        }
      />

      <NewRecurringMenu
        at={addAt}
        align={addFrom}
        onClose={() => {
          setAddAt(null)
          setAddFrom('end')
        }}
      />

      {/* The loading state is the page's own shape, not three grey
          rectangles: the hero, the stat row and the list, at the sizes
          they arrive at, so nothing below them moves when they do. */}
      {loading ? (
        <div className="px-5 mt-2 flex flex-col gap-7">
          <SkeletonHero />
          <Skeleton className="h-[390px] rounded-2xl" />
          <SkeletonList rows={3} />
        </div>
      ) : enriched.length === 0 ? (
        <>
          <EmptyState
            art="repeat"
            title="Nothing recurring yet"
            body="Bills, your pay and money you move to savings: anything that repeats."
            action={
              <Button
                aria-haspopup="menu"
                onClick={e => {
                  setAddFrom('center')
                  setAddAt(anchorOf(e.currentTarget))
                }}
                className="px-5"
              >
                Add the first one
              </Button>
            }
          />
          <BillSpots
            className="mt-2"
            transactions={transactions ?? []}
            recurring={allRec ?? []}
            categories={categories ?? []}
          />
          <div className="mt-2">{dueSections}</div>
        </>
      ) : (
        <>
          <MonthFigure
            label={cal.figure.label}
            amount={cal.figure.amount}
            totalMonthly={totalMonthly}
            activeBillCount={activeBills.length}
            monthlyIncome={monthlyIncome}
          />
          <BillCalendar
            className="mx-3 mt-5"
            month={cal.month}
            first={cal.first}
            last={cal.last}
            onMonth={cal.showMonth}
            days={cal.days}
            today={cal.today}
            day={cal.day}
            onDay={date => {
              // The list for a day is under Upcoming, so picking one goes there.
              setTab('upcoming')
              cal.pickDay(date)
            }}
          />

          {/* Closes once the last one is moved or skipped, and opens when a
              day comes round with the page in view, instead of the list
              under it jumping. */}
          <AnimatePresence initial={false}>
            {toMove.length > 0 && (
              <PresenceItem key="to-move" appear="expand">
                <ToMoveCard due={toMove} onMove={() => setMoveOpen(true)} />
              </PresenceItem>
            )}
          </AnimatePresence>

          {/* ── Which list ── */}
          <div className="px-5 mt-6">
            <Segmented
              label="Which bills"
              options={[
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'all', label: 'All' },
              ]}
              value={tab}
              onChange={setTab}
            />
          </div>

          {tab === 'upcoming' ? (
            <MonthTab cal={cal} dueSections={dueSections} />
          ) : (
            <FrequencyGroups groups={groups} onOpen={openDetail} />
          )}

          {/* Bills the ledger shows that are not on this list yet, and nothing
              at all when there are none. Under your own: what you know you
              owe comes before what the app thinks you might. */}
          <BillSpots
            className="mt-7"
            transactions={transactions ?? []}
            recurring={allRec ?? []}
            categories={categories ?? []}
          />
        </>
      )}

      <TransferMoveSheet open={moving} onClose={closeMove} due={toMove} />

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
