import { useCallback, useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

import db from '@/db/db'
import { postRecurringCharge, deleteTxGroup } from '@/db/txHelpers'
import { CardThumb } from '@/features/accounts/components/AccountLine'
import OverdrawWarningSheet from '@/features/logging/components/OverdrawWarningSheet'
import TxConfirmSheet from '@/features/logging/components/TxConfirmSheet'
import {
  repeatsLabel,
  FREQ_SHORT,
  toMonthlyAmount,
  billingLine,
  dueStatus,
  DUE_TONE,
  fmtDateFull,
  transferDateLine,
} from '@/features/recurring/lib/recurring'
import DeleteConfirmSheet from '@/shared/components/DeleteConfirmSheet'
import { IconChevronLeft } from '@/shared/components/Icons'
import { IconTrash } from '@/shared/components/Icons'
import PageHeader from '@/shared/components/PageHeader'
import { useBack } from '@/shared/hooks/useBack'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { leaveThen } from '@/shared/lib/backGuard'
import { currencyOfAccountName, currencyOfTx } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { isoToDateInput } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import ActionList from '@/shared/ui/ActionList'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import DetailRow from '@/shared/ui/DetailRow'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'
import SectionLabel from '@/shared/ui/SectionLabel'
import Skeleton, { SkeletonList, SkeletonRow } from '@/shared/ui/Skeleton'
import { deleteRecurringRemote } from '@/sync/sync'

import BillMark from './BillMark'
import TransferMoveSheet from './TransferMoveSheet'

import type { OverdrawError } from '@/db/txHelpers'
import type { Recurring, Transaction } from '@/types'

// ── Formatters ─────────────────────────────────────────────────────────────────

// ── Icons ──────────────────────────────────────────────────────────────────────

function IconPause() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 4v16M16 4v16" />
    </svg>
  )
}

function IconPlay() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
    </svg>
  )
}

function IconBolt() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13 2 4.09 12.78A1 1 0 0 0 5 14h6v8l8.91-10.78A1 1 0 0 0 19 10h-6V2Z" />
    </svg>
  )
}

// ── Pieces ─────────────────────────────────────────────────────────────────────

/**
 * A heading, and optionally a figure beside it.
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
 * One of the two verbs, as a glass tile.
 *
 * The reference pairs "Cancel subscription" with "Split bill" this way, and
 * the shape is doing real work: two tiles side by side read as a choice
 * between equals, where a stacked pair reads as a primary and a fallback.
 * These two genuinely are equals - one changes whether the bill runs, the
 * other settles it now.
 */
interface ActionTileProps {
  icon: React.ReactNode
  label: string
  sub?: string
  onClick: () => void
  disabled?: boolean
  tone?: 'plain' | 'accent'
}

function ActionTile({ icon, label, sub, onClick, disabled, tone = 'plain' }: ActionTileProps) {
  return (
    <Card
      as="button"
      interactive
      padding="sm"
      onClick={onClick}
      disabled={disabled}
      className={['flex items-center gap-3 min-h-[62px]', disabled ? 'opacity-40' : ''].join(' ')}
    >
      <span
        className={[
          'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
          tone === 'accent'
            ? 'bg-primary/[0.12] text-primary'
            : 'bg-slate-100 dark:bg-white/[0.08] text-slate-500 dark:text-slate-300',
        ].join(' ')}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-13 font-semibold text-slate-800 dark:text-white truncate">{label}</span>
        {sub && <span className="block text-11 text-slate-500 dark:text-slate-400 truncate">{sub}</span>}
      </span>
    </Card>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function RecurringDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()

  const recId = Number(id)

  const [posting, setPosting] = useState(false)
  const [confirmPost, setConfirmPost] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [overdraw, setOverdraw] = useState<{ accountName: string; balance: number; amount: number } | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const [deleting, setDeleting] = useState(false)

  /**
   * undefined means "still loading"; null means "there is no such bill".
   *
   * The distinction needs the `?? null`, because Dexie's get() resolves to
   * undefined for a missing key - the same value useLiveQuery returns before
   * its first result. Without the coalesce a deleted bill would sit on the
   * skeleton forever instead of saying it had gone.
   *
   * The isFinite guard is for /recurring/abc: Dexie throws on an invalid key
   * and useLiveQuery rethrows, so an unparseable URL would crash the app
   * rather than show the not-found state written for exactly that case.
   */
  const rec = useLiveQuery(
    (): Promise<Recurring | null> =>
      Number.isFinite(recId) ? db.recurring.get(recId).then(r => r ?? null) : Promise.resolve(null),
    [recId],
    undefined,
  )
  /* A bill is charged to an account, so its figure is in that account's
     currency - the whole page is about this one bill. */
  const billCur = currencyOfAccountName(rec?.account)
  /* Income that arrives on a schedule - a salary - uses this same page: it
     is marked received rather than posted, and it has a history rather than
     a bill's. */
  const income = rec?.type === 'inflow'
  /* A transfer too: moved rather than posted, from the check sheet the
     reminder opens, and its details are where it leaves and where it goes. */
  const transfer = rec?.type === 'transfer'
  const noun = income ? 'income' : transfer ? 'transfer' : 'bill'
  const [moveOpen, setMoveOpen] = useState(false)
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])

  /**
   * Every charge this bill has actually posted.
   *
   * Three ways of asking, because a charge can be linked three ways and the
   * strongest one is the newest.
   *
   *   recurringSyncId  the bill's STABLE id. Survives a re-creation, a
   *                    restore and a second device. See 017.
   *
   *   recurringId      the bill's local Dexie id. Correct on the device that
   *                    posted the charge and meaningless anywhere else - it
   *                    is never sent to Supabase, so on a phone that received
   *                    its ledger from a pull it is simply absent.
   *
   *   the description  for the year of charges written before any of this.
   *                    postRecurringCharge sets it to the bill's name, so the
   *                    match is exact rather than fuzzy; the cost is that an
   *                    expense typed by hand with the same name and category
   *                    joins the list, which is a better failure than a
   *                    history that is permanently empty.
   *
   * A union, deduplicated by id: a bill can easily have charges of more than
   * one vintage.
   *
   * None of the three is indexed, so this is a cursor scan. That is fine HERE
   * and would not be on a list - one query, one screen, one bill.
   */
  const charges = useLiveQuery(
    async (): Promise<Transaction[]> => {
      if (!rec) return []
      const all = await db.transactions.toArray()
      const syncId = rec.syncId
      return all.filter(
        t =>
          (syncId && t.recurringSyncId === syncId) ||
          (Number.isFinite(recId) && t.recurringId === recId) ||
          (!t.recurringSyncId &&
            !t.recurringId &&
            t.type === (rec.type === 'inflow' ? 'inflow' : 'expense') &&
            t.description === rec.name &&
            t.category === rec.category),
      )
    },
    [recId, rec?.syncId, rec?.name, rec?.category, rec?.type],
    undefined,
  )

  const history = useMemo(() => {
    if (!charges) return null
    return charges.slice().sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
  }, [charges])

  const paidTotal = useMemo(() => (history ?? []).reduce((s, t) => s + (t.amount ?? 0), 0), [history])

  /**
   * "Active since" comes from the FIRST posted charge, not from a createdAt
   * column.
   *
   * A local createdAt would have been easier and would have been a quiet lie:
   * recurringToRow does not push it, so it would vanish on a fresh device
   * while the bill itself came back intact. The first charge is synced data,
   * so this figure survives - and it only appears once there is history,
   * which is honest. Before the first charge the bill has not been active
   * since anything.
   */
  const activeSince = useMemo(() => {
    if (!history?.length) return null
    const first = history[history.length - 1]
    // The local day of the first charge, not the UTC one.
    return first?.date ? fmtDateFull(isoToDateInput(first.date)) : null
  }, [history])

  const cat = useMemo(() => (categories ?? []).find(c => c.name === rec?.category), [categories, rec])
  const acct = useMemo(() => (accounts ?? []).find(a => a.name === rec?.account), [accounts, rec])
  const toAcct = useMemo(() => (accounts ?? []).find(a => a.name === rec?.toAccount), [accounts, rec])
  // The check sheet for this one transfer, which may be moved early from here.
  const moveList = useMemo(() => (rec ? [rec] : []), [rec])
  const closeMove = useCallback(() => setMoveOpen(false), [])
  const due = rec ? dueStatus(rec.nextDate) : null
  const monthly = rec ? toMonthlyAmount(rec.amount, rec.frequency) : 0

  /* Back to where you came from - Home's card, the list scrolled halfway -
     not always to the list: going there by a new navigation dropped the
     list's scroll and grew the history, so the system Back reopened this
     page. The list when there is nothing behind (shared/hooks/useBack.ts). */
  const back = useBack('/recurring')

  async function handlePost({ force = false } = {}) {
    if (!rec) return
    setConfirmPost(false)
    setPosting(true)
    try {
      const { tx, alreadyPaid } = await postRecurringCharge(rec, { allowOverdraw: force })
      // Paid already, here or on another device (db/bills.ts): the bill moved on, nothing was charged.
      if (alreadyPaid) {
        showToast(`${rec.name} is already paid for that date`)
        return
      }
      /* Undo, because a posted bill moves three things at once - a
         transaction appears, the account balance drops, and the bill's due
         date jumps a period - and finding all three to put back by hand is
         not a reasonable ask of someone who tapped the wrong row.

         deleteTxGroup does exactly that reversal and already did before this
         existed; it is what deleting the charge from history runs. It also
         writes a sync tombstone, so an undone post does not come back on the
         next pull.

         runAction in ToastContext nulls its own ref and dismisses before
         calling, so this cannot fire twice and double-credit the balance. */
      showToast(
        `${rec.name} ${income ? 'received' : 'posted'}`,
        'success',
        tx
          ? {
              actionLabel: 'Undo',
              onAction: async () => {
                try {
                  await deleteTxGroup([tx])
                  showToast('Undone')
                } catch (err) {
                  console.error('[RecurringDetail] undo post failed:', err)
                  showToast('Could not undo that. Try again.', 'error')
                }
              },
            }
          : {},
      )
    } catch (e) {
      const err = e as OverdrawError | null
      if (err?.name === 'OverdrawError') {
        setOverdraw({ accountName: err.account, balance: err.balance, amount: err.amount })
        return
      }
      console.error('[RecurringDetail] post failed:', e)
      showToast('Could not post it. Try again.', 'error')
    } finally {
      setPosting(false)
    }
  }

  async function handleToggle() {
    if (!rec) return
    setToggling(true)
    try {
      await db.recurring.update(rec.id!, { active: !rec.active })
    } catch (e) {
      console.error('[RecurringDetail] toggle failed:', e)
      showToast('Could not update it. Try again.', 'error')
    } finally {
      setToggling(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await db.recurring.delete(recId)
      await deleteRecurringRemote(recId, rec?.name, rec?.syncId)
      showToast(income ? 'Income deleted' : transfer ? 'Transfer deleted' : 'Bill deleted')
      // The question's own Back step first, or this only closes the question.
      leaveThen(back)
    } catch (e) {
      console.error('[RecurringDetail] delete failed:', e)
      showToast('Could not delete it. Try again.', 'error')
      setDeleting(false)
    }
  }

  // Loading, and gone. Deleting from the edit sheet lands on the second of
  // these, and so does a stale link, so both have to be real states.
  if (rec === undefined) {
    return (
      <div className="px-5 pt-safe-header">
        <Skeleton className="h-9 w-9 rounded-full" />
        {/* 116px, which is what the bill card measures - so the card does not
            grow into place when the row arrives. */}
        <Skeleton className="mt-6 h-[116px] rounded-2xl" />
        <SkeletonList rows={3} className="mt-7" />
      </div>
    )
  }

  if (!rec) {
    return (
      <div className="px-5 pt-safe-header">
        <IconButton label="Back to recurring" className="subpage-back" onClick={back}>
          <IconChevronLeft />
        </IconButton>
        <EmptyState
          className="mt-8"
          art="notFound"
          title="Not found"
          body="It may have been deleted."
          action={
            <Button variant="tint" className="px-5" onClick={back}>
              Back to recurring
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="pb-page">
      {/* ── Header: back, centred name, one door to editing ── */}
      <PageHeader
        title={rec.name}
        backLabel="Back to recurring"
        onBack={back}
        action={
          <Button
            variant="tint"
            size="xs"
            className="shrink-0 px-4"
            onClick={() => navigate(`/recurring/${rec.id}/edit`)}
          >
            Edit
          </Button>
        }
      />

      {/* ── The bill itself ──
          Icon, name and price together, the way the reference leads with the
          service rather than with a chart. The amount is the largest thing on
          the card because it is the question you opened this page to answer. */}
      <section className="px-5 mt-1">
        <Card clip padding="md">
          {/* Two lines, and only ever two.

              There used to be a third, and it was "Paused", or "Active since
              May 2025", or nothing at all, depending on the bill - so the
              card stood at three different heights and pausing one visibly
              resized it. A card that changes shape when its state changes
              reads as something you assembled rather than something the app
              draws.

              Both remaining lines always render, so the height is constant
              by construction rather than by a min-height. The state says
              itself in a chip beside the name - a column the name already
              occupies, so saying it costs no height - and in the dimmed
              glyph and greyed figure, which is what tells you at a glance
              without reading anything. The facts it used to carry are in
              the Details list below, where the rest of the facts are. */}
          <div className="flex items-center gap-3.5">
            {/* The brand's own mark, which the bills LIST has drawn all
                along - this page was still painting the generic category tile,
                so Netflix was a red repeat-arrows glyph here and the Netflix
                logo one screen back. BillMark falls through to that same tile
                for a bill no icon set knows ("Gym", "Meralco"), so nothing
                regresses; it just stops ignoring the art we already ship.

                `dim` is the component's own paused treatment, which replaces
                the opacity-40/saturate-50 this had bolted on the outside. */}
            <BillMark
              name={rec.name}
              cat={cat}
              transfer={transfer}
              size={30}
              dim={!rec.active}
              boxClass="w-14 h-14 rounded-2xl"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-15 font-semibold text-slate-900 dark:text-white truncate">{rec.name}</p>
                {/* Paused still says so - it changes what every date on this
                    page means - but as a chip in a column the name already
                    occupies, so saying it costs no height. */}
                {!rec.active && (
                  <span
                    className="shrink-0 px-2 py-0.5 rounded-full text-11 font-semibold
                    bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                  >
                    Paused
                  </span>
                )}
              </div>

              <p
                className={`mt-0.5 text-22 leading-tight font-semibold tracking-tight tabular-nums ${
                  !rec.active
                    ? 'text-slate-400 dark:text-slate-500'
                    : income
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-900 dark:text-white'
                }`}
              >
                {income ? '+' : ''}
                {fmt(rec.amount, billCur)}
                <span className="text-13 font-medium text-slate-500 dark:text-slate-400 ml-1">
                  /{FREQ_SHORT[rec.frequency] ?? rec.frequency}
                </span>
              </p>
            </div>
          </div>
        </Card>

        {/* The billing line, outside the card and centred, so it reads as a
            caption on the whole bill rather than one more field in it. */}
        <p
          className={`mt-3 text-center text-13 ${
            !rec.active
              ? 'text-slate-400 dark:text-slate-500'
              : income
                ? 'text-slate-500 dark:text-slate-400'
                : transfer && due?.tone === 'late'
                  ? DUE_TONE.soon
                  : (DUE_TONE[due?.tone as keyof typeof DUE_TONE] ?? 'text-slate-500 dark:text-slate-400')
          }`}
        >
          {transfer ? transferDateLine(rec.nextDate) : billingLine(rec.nextDate, income)}
        </p>
      </section>

      {/* ── The two verbs ── */}
      <section className={`px-5 mt-4 grid gap-3 ${rec.active ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {/* No sub-labels. They read "Stop reminders" and the amount - one
            explaining a word that needs no explanation, the other repeating a
            figure from the card directly above. */}
        <ActionTile
          icon={rec.active ? <IconPause /> : <IconPlay />}
          label={rec.active ? 'Pause' : 'Resume'}
          onClick={handleToggle}
          disabled={toggling}
        />
        {/* Only while it is running. A paused bill is off the schedule -
            upcoming, reminders and the forecast all skip it - so posting one
            would charge something the app has been told to leave alone. Resume
            first; the tile then spans the row rather than sit in half of it. */}
        {rec.active && (
          <ActionTile
            icon={<IconBolt />}
            label={posting ? 'Saving…' : income ? 'Mark received' : transfer ? 'Move now' : 'Post now'}
            onClick={() => (transfer ? setMoveOpen(true) : setConfirmPost(true))}
            disabled={posting}
            tone="accent"
          />
        )}
      </section>

      {/* ── The facts ──
          Rows, not links: none of them is tappable and none carries a
          chevron, which is the same choice AccountDetail makes. There is
          exactly one door to editing on this page, the pill in the header,
          and five rows that all opened the same sheet would look like five
          different destinations. */}
      <section className="mt-7">
        <SectionLabel inset="gutter" gap="tight">
          Details
        </SectionLabel>
        <div className="px-5">
          <Card clip>
            {/* The account as its card, the same way the transaction
                sheets draw it - a coloured name is not how you recognise an
                account anywhere else in the app. */}
            <DetailRow
              label={transfer ? 'From' : 'Account'}
              value={
                acct ? (
                  <span className="inline-flex items-center gap-2 align-middle">
                    <CardThumb account={acct} sm />
                    {acct.name}
                  </span>
                ) : (
                  rec.account || '—'
                )
              }
            />
            {transfer ? (
              <DetailRow
                label="To"
                value={
                  toAcct ? (
                    <span className="inline-flex items-center gap-2 align-middle">
                      <CardThumb account={toAcct} sm />
                      {toAcct.name}
                    </span>
                  ) : (
                    rec.toAccount || 'Not set yet'
                  )
                }
              />
            ) : (
              <DetailRow label="Category" value={rec.category || '—'} />
            )}
            {/* Just "Monthly". It read "Monthly · every month", which says
                the same thing twice - the label is already "Repeats". */}
            <DetailRow label="Repeats" value={repeatsLabel(rec)} />
            <DetailRow
              label={income || transfer ? 'Next' : 'Next charge'}
              value={rec.nextDate ? fmtDateFull(rec.nextDate) : 'No date set'}
              tone={!income && !transfer && rec.active && due?.tone === 'late' ? 'text-red-500 dark:text-red-400' : ''}
            />
            {/* Only where it says something the amount above does not. On a
                monthly bill this row would repeat the hero verbatim. */}
            {rec.frequency !== 'monthly' && (
              <DetailRow
                label={income || transfer ? 'A month' : 'Monthly cost'}
                value={`${fmt(monthly, billCur)} /mo`}
              />
            )}
            <DetailRow
              label="Status"
              value={rec.active ? 'Active' : 'Paused'}
              tone={rec.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}
              /* Came off the hero with the third line. How long you have had
                 a subscription is a fact about it, not a headline. */
              sub={activeSince ? `Since ${activeSince}` : null}
              isLast
            />
          </Card>
        </div>
      </section>

      {/* ── What it has actually cost ── */}
      <section className="mt-7">
        <SectionLabel
          inset="gutter"
          gap="tight"
          action={
            history?.length ? (
              <span className="text-12 tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {fmt(paidTotal, billCur)}
              </span>
            ) : null
          }
        >
          {income || transfer ? 'History' : 'Billing history'}
        </SectionLabel>
        <div className="px-5">
          <Card clip>
            {history === null ? (
              <SkeletonRow lines={1} />
            ) : history.length === 0 ? (
              <EmptyState
                size="sm"
                art="receipt"
                title={income ? 'Nothing received yet' : transfer ? 'Nothing moved yet' : 'Nothing charged yet'}
              />
            ) : (
              /* Six, not all of them. Past half a year the list stops being a
                 record you read and becomes one you scroll, and Transactions
                 is already the place for that. */
              history.slice(0, 6).map((t, i, arr) => (
                <DetailRow
                  key={t.id ?? t.txId ?? i}
                  label={new Date(t.date).toLocaleDateString('en-PH', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                  value={fmt(t.amount, currencyOfTx(t))}
                  isLast={i === arr.length - 1 && history.length <= 6}
                />
              ))
            )}
            {history && history.length > 6 && (
              <div className="px-4 py-3">
                <p className="text-12 text-slate-500 dark:text-slate-400">{history.length - 6} earlier</p>
              </div>
            )}
          </Card>
        </div>
      </section>

      {/* ── Delete ──
          Bottom of the page, and never a tile beside the other actions: it is
          not a peer of Pause.

          The second step is a drag, not a second tap. Tapping again is the
          same gesture as the one you may have made by accident, and this page
          already asks for a drag to POST a charge - asking for less to
          destroy the bill had it backwards. */}
      <section className="px-5 mt-7">
        <ActionList
          actions={[
            {
              label: `Delete ${noun}`,
              icon: <IconTrash size={18} />,
              danger: true,
              onSelect: () => setConfirmDel(true),
            },
          ]}
        />
      </section>

      <DeleteConfirmSheet
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={handleDelete}
        busy={deleting}
        title={`Delete this ${noun}?`}
        body={
          income
            ? 'What you already received stays in the ledger. Only the schedule goes.'
            : transfer
              ? 'Transfers already made stay in the ledger. Only the schedule goes.'
              : 'Charges already posted stay in the ledger. Only the reminder goes.'
        }
        amount={fmt(rec.amount ?? 0, billCur)}
      >
        <DetailRow label={income ? 'Income' : transfer ? 'Transfer' : 'Bill'} value={rec.name} padded={false} isLast />
        {rec.category && <DetailRow label="Category" value={rec.category} padded={false} isLast />}
        <DetailRow label="Repeats" value={repeatsLabel(rec)} padded={false} isLast />
      </DeleteConfirmSheet>

      {/* The same sheet the expense form uses to review a transaction before
          saving it, which is what this is - so posting a bill and saving an
          expense are one habit rather than two. onSaveTemplate is left off,
          which is what hides its save-as-template row: a bill is already the
          template.

          It exists because Post now was a single tap that wrote a
          transaction, moved a balance and advanced a due date, sitting
          directly under a row you might have opened by mistake. */}
      <TxConfirmSheet
        open={confirmPost}
        onClose={() => setConfirmPost(false)}
        onConfirm={() => handlePost()}
        saving={posting}
        type={income ? 'inflow' : 'expense'}
        amount={rec.amount}
        description={rec.name}
        category={cat}
        account={acct}
        swipeToConfirm
        confirmLabel={income ? 'Swipe to mark received' : 'Swipe to post bill'}
        savingLabel="Saving…"
      />

      {transfer && <TransferMoveSheet open={moveOpen} onClose={closeMove} due={moveList} />}

      <OverdrawWarningSheet
        open={!!overdraw}
        onClose={() => setOverdraw(null)}
        onSaveAnyway={() => {
          setOverdraw(null)
          handlePost({ force: true })
        }}
        accountName={overdraw?.accountName}
        balance={overdraw?.balance}
        amount={overdraw?.amount}
      />
    </div>
  )
}
