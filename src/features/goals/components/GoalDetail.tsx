import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

import db from '@/db/db'
import { AccountChip } from '@/features/accounts/components/AccountPickerSheet'
import { goalLine, inLastMonth } from '@/features/goals/lib/goalLine'
import { allocateGoals, isFundable, pace, monthsUntil } from '@/features/goals/lib/goals'
import DeleteConfirmSheet from '@/shared/components/DeleteConfirmSheet'
import { IconArchive, IconTrash, IconUnarchive } from '@/shared/components/Icons'
import SubPage from '@/shared/components/SubPage'
import { useBack } from '@/shared/hooks/useBack'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import useRates from '@/shared/hooks/useRates'
import { leaveThen } from '@/shared/lib/backGuard'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import { useToast } from '@/shared/providers/ToastContext'
import ActionList from '@/shared/ui/ActionList'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import DetailRow from '@/shared/ui/DetailRow'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import SectionLabel from '@/shared/ui/SectionLabel'
import Skeleton, { SkeletonList } from '@/shared/ui/Skeleton'
import { deleteGoalRemote } from '@/sync/sync'

import GoalFormSheet from './GoalFormSheet'
import { GoalRing, fmtTargetDate, fmtDateFull } from './Shared'

/**
 * One goal.
 *
 * ── What this page is for ──
 *
 * The grid it comes from can hold a ring, a name and one line. Everything a
 * goal knows that does not fit in one line is here, and the most important
 * of it is the part the old list could never show at all: WHERE the money is.
 *
 * A goal's progress is a claim on real balances, split between goals by rank
 * (features/goals/lib/goals.ts has the waterfall). So "84%" is the end of a sentence whose
 * beginning is "₱64,906 of it is in BPI and ₱18,794 in Maya Savings" - and
 * when a goal is stuck at zero with two accounts attached, the only useful
 * thing the app can say is which goals took the money first. That is the
 * "Funded by" card, and it is why this page exists rather than a bigger row.
 */
export default function GoalDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  // Back to where you came from; the goals when there is nothing behind.
  const back = useBack('/goals')
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const [working, setWorking] = useState(false)
  const { showToast } = useToast()

  /* Both moved here from GoalFormSheet, unchanged apart from where they
     live. Archiving is reversible and says what it frees up, because the
     other goals' figures are about to move. */
  async function handleArchive() {
    setWorking(true)
    try {
      const on = !goal!.archivedAt
      await db.goals.update(goal!.id!, {
        archivedAt: on ? new Date().toISOString() : null,
        updatedAt: new Date().toISOString(),
        synced: 0,
      })
      showToast(on ? 'Archived, its funding is freed up' : 'Goal restored')
    } catch (e) {
      console.error('[GoalDetail] archive failed:', e)
      showToast('Could not archive the goal. Try again.', 'error')
    } finally {
      setWorking(false)
    }
  }

  async function handleDelete() {
    setWorking(true)
    try {
      await db.goals.delete(goal!.id!)
      // Without this the next pull puts it back from the cloud.
      await deleteGoalRemote(goal!.name, goal!.syncId)
      showToast('Goal deleted')
      /* Leaving the page it was about, with replace so Back does not walk
         into a dead route. */
      leaveThen(() => navigate('/goals', { replace: true }))
    } catch (e) {
      console.error('[GoalDetail] delete failed:', e)
      showToast('Could not delete the goal. Try again.', 'error')
      setWorking(false)
    }
  }

  const goalRows = useLiveQuery(() => db.goals.toArray(), [], undefined)
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], undefined)
  const baseCurrency = useBaseCurrency()
  const { table: rates } = useRates()

  const today = useMemo(() => new Date(), [])

  /* The whole allocation, not just this goal. The split is the point: what
     this goal has depends on every goal ranked above it, so there is no way
     to compute one in isolation. */
  const alloc = useMemo(
    () => allocateGoals({ goals: goalRows ?? [], accounts: accounts ?? [], base: baseCurrency, rates }),
    [goalRows, accounts, baseCurrency, rates],
  )

  const goalId = Number(id)
  // alloc.goals, not alloc.active - an archived goal still has a page.
  const goal = alloc.goals.find(g => g.id === goalId)

  const loading = goalRows === undefined || accounts === undefined

  /* Every account this goal draws on, INCLUDING the ones that gave it
     nothing. `sources` only lists the accounts money actually came from, so
     on its own it makes an unfunded goal look like it has no accounts
     attached - when the truth is that a goal above it emptied them. */
  const funding = useMemo(() => {
    if (!goal) return []
    const byName = new Map((accounts ?? []).filter(isFundable).map(a => [a.name, a]))
    return (goal.accounts ?? [])
      .map(name => {
        const acct = byName.get(name)
        if (!acct) return null
        const amount = (goal.sources ?? []).find(s => s.account === name)?.amount ?? 0
        const split = alloc.byAccount[name]
        // The goals ranked above this one that took from the same account.
        const ahead = (split?.goals ?? []).filter(g => g.goalId !== goal.id).map(g => g.name)
        return { acct, amount, split, ahead }
      })
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
  }, [goal, accounts, alloc])

  if (loading) {
    return (
      <SubPage title="Goal">
        <div className="px-5">
          <Skeleton className="w-[168px] h-[168px] rounded-full mx-auto mt-4" />
          <Skeleton className="h-9 w-48 rounded-md mx-auto mt-6" />
          <Skeleton className="h-4 w-32 rounded-md mx-auto mt-3" />
          <SkeletonList rows={3} className="mt-8" />
        </div>
      </SubPage>
    )
  }

  if (!goal) {
    return (
      <SubPage title="Goal" onBack={back}>
        <EmptyState
          className="mt-8"
          art="notFound"
          title="Goal not found"
          body="It may have been deleted."
          action={
            <Button variant="tint" className="px-5" onClick={() => navigate('/goals')}>
              Back to goals
            </Button>
          }
        />
      </SubPage>
    )
  }

  const p = pace(goal, today)
  const overdue = !!p && !p.done && p.overdue
  const dateLabel = fmtTargetDate(goal.targetDate)
  const months = goal.targetDate ? monthsUntil(goal.targetDate, today) : null

  return (
    <SubPage
      title={goal.name}
      onBack={back}
      action={
        <Button variant="tint" size="xs" className="shrink-0 px-4" onClick={() => setEditOpen(true)}>
          Edit
        </Button>
      }
    >
      {/* ── The ring, large ── */}
      <div className="flex flex-col items-center px-5 mt-2">
        <GoalRing pct={goal.progress} complete={goal.complete} muted={goal.archived} size={168} stroke={11}>
          <span className="text-[46px] leading-none" aria-hidden="true">
            {goal.icon || '🎯'}
          </span>
          <span
            className={`mt-2.5 text-14 font-bold tabular-nums ${
              goal.complete ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {Math.round(goal.progress)}%
          </span>
        </GoalRing>

        <p className="mt-6 text-34 leading-none font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {fmt(goal.saved)}
        </p>
        <p className="mt-2 text-13 text-slate-500 dark:text-slate-400 tabular-nums">of {fmt(goal.target)}</p>

        {/* The one sentence the numbers cannot say: whether this is on
            course. It is the whole reason a goal takes a date. */}
        {goal.archived ? (
          <p className="mt-3 text-13 font-medium text-slate-400 dark:text-slate-500">Archived, holding no money</p>
        ) : goal.linkedCount === 0 ? (
          <p className="mt-3 text-13 font-medium text-amber-600 dark:text-amber-400">
            No account attached, so this cannot move
          </p>
        ) : goal.complete ? (
          <p className="mt-3 text-13 font-medium text-emerald-600 dark:text-emerald-400">
            Fully funded{dateLabel ? `, ahead of ${dateLabel}` : ''}
          </p>
        ) : overdue ? (
          <p className="mt-3 text-13 font-medium text-red-500 dark:text-red-400">
            {fmtCompact(goal.remaining)} short. {dateLabel} has passed
          </p>
        ) : p ? (
          <p className="mt-3 text-13 font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {inLastMonth(p)
              ? `${goalLine(goal, today, fmtCompact).text} to reach it`
              : `${fmtCompact(p.perMonth)} a month to reach it by ${dateLabel}`}
          </p>
        ) : null}
      </div>

      {/* ── The figures the hero does not carry ── */}
      <section className="px-5 mt-7">
        <Card clip>
          <DetailRow
            label="Still to save"
            value={fmt(goal.remaining)}
            tone={goal.complete ? 'text-emerald-600 dark:text-emerald-400' : ''}
          />
          <Divider inset="row" />
          <DetailRow
            label="Target date"
            value={goal.targetDate ? fmtDateFull(goal.targetDate) : 'Not set'}
            sub={
              goal.targetDate && months !== null && !overdue ? `${months} month${months === 1 ? '' : 's'} away` : null
            }
            tone={
              overdue ? 'text-red-500 dark:text-red-400' : goal.targetDate ? '' : 'text-slate-400 dark:text-slate-500'
            }
            isLast={!p || p.done || overdue}
          />
          {/* Only when there is somewhere to pace TO, and something left to
              pace. A monthly figure on a funded goal is arithmetic about a
              question nobody has. */}
          {p && !p.done && !overdue && (
            <>
              <Divider inset="row" />
              <DetailRow label="Monthly pace" value={fmt(p.perMonth)} isLast />
            </>
          )}
        </Card>
      </section>

      {/* ── Where the money is ── */}
      <section className="mt-7">
        <SectionLabel inset="gutter" gap="loose">
          Funded by
        </SectionLabel>
        <div className="px-5">
          {funding.length === 0 ? (
            <Card padding="md">
              <Button variant="tint" size="sm" className="px-4" onClick={() => setEditOpen(true)}>
                Attach an account
              </Button>
            </Card>
          ) : (
            <Card clip>
              {funding.map(({ acct, amount, split, ahead }, i) => (
                <div key={acct.name}>
                  <div className="flex items-center gap-3 px-4 py-3">
                    <AccountChip acct={acct} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-13 font-semibold text-slate-800 dark:text-white truncate">
                          {acct.name}
                        </span>
                        <span
                          className={`text-13 font-semibold tabular-nums shrink-0 ${
                            amount > 0 ? 'text-slate-800 dark:text-white' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {fmt(amount)}
                        </span>
                      </div>
                      {/* The explanation, when there is one to give. A zero
                          here is never "the account is empty" without saying
                          so, and it is usually "a goal above took it" - which
                          is the single most confusing thing about a waterfall
                          if the app stays quiet about it. */}
                      <p className="mt-0.5 text-11 text-slate-400 dark:text-slate-500 truncate tabular-nums">
                        {amount === 0 && ahead.length > 0
                          ? `Claimed by ${ahead.join(', ')}`
                          : amount === 0 && (split?.balance ?? 0) === 0
                            ? 'Nothing in this account'
                            : `${fmtCompact(split?.balance ?? 0)} balance · ${fmtCompact(split?.unassigned ?? 0)} free`}
                      </p>
                    </div>
                  </div>
                  {i < funding.length - 1 && <Divider inset="row" />}
                </div>
              ))}
            </Card>
          )}
        </div>
      </section>

      {/* ── Archiving and deleting ──

          On the goal rather than in the form that edits it. Editing is
          changing what the goal SAYS; these change whether it exists at all,
          and burying them under a Save button meant opening a form you did
          not want in order to reach them. Same place a person's page keeps
          them, and the same order: the reversible one first. */}
      <section className="px-5 mt-7">
        <ActionList
          actions={[
            {
              label: goal.archived ? 'Restore goal' : 'Archive goal',
              icon: goal.archived ? <IconUnarchive size={18} /> : <IconArchive size={18} />,
              disabled: working,
              onSelect: handleArchive,
            },
            {
              label: 'Delete goal',
              icon: <IconTrash size={18} />,
              danger: true,
              disabled: working,
              onSelect: () => setConfirmDel(true),
            },
          ]}
          note={
            goal.archived
              ? 'Archived, so it is not claiming any of your balance.'
              : 'Archiving frees the money it is holding for the goals below it.'
          }
        />
      </section>

      <DeleteConfirmSheet
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={handleDelete}
        busy={working}
        title={`Delete ${goal.name}?`}
        body="Your money stays where it is."
        amount={fmt(goal.target ?? 0)}
      >
        <DetailRow label="Saved" value={fmt(goal.saved ?? 0)} padded={false} isLast />
        <DetailRow label="Balance" value="Untouched" padded={false} isLast />
      </DeleteConfirmSheet>

      <GoalFormSheet
        open={editOpen}
        goal={goal}
        accounts={accounts}
        allGoals={goalRows}
        onClose={() => setEditOpen(false)}
        /* Deleting the subject of a page has to leave it, or the next paint
           is "Goal not found" on a screen you were just editing. `replace`
           so Back does not walk into the same dead route. */
        onDeleted={() => leaveThen(() => navigate('/goals', { replace: true }))}
      />
    </SubPage>
  )
}
