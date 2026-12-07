import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

/* budgetTone only. The horizontal meter this page used to headline with is
   now an arc; Dashboard still renders BudgetMeter, so the component stays. */
import db from '@/db/db'
import { postCardPayment } from '@/db/txHelpers'
import { budgetLevel, isBudgeted } from '@/features/budget/lib/budgetLevels'
import {
  effectiveLimit,
  monthKey,
  prevMonth,
  sweepable,
  sweepOutcome,
  sweptKey,
  SWEPT_MOVED,
  SWEPT_DISMISSED,
} from '@/features/budget/lib/rollover'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { isSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { IconChevronRight } from '@/shared/components/Icons'
import PageHeader from '@/shared/components/PageHeader'
import { useBack } from '@/shared/hooks/useBack'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { roundMoney } from '@/shared/lib/money/currency'
import { txBase } from '@/shared/lib/money/fxContext'
import { fmt, fmtCompact, baseSymbol } from '@/shared/lib/money/money'
import { txMonthKey } from '@/shared/lib/txDate'
import { useTheme } from '@/shared/providers/ThemeContext'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import ProgressBar from '@/shared/ui/ProgressBar'
import SectionLabel from '@/shared/ui/SectionLabel'
import { SkeletonHero, SkeletonList } from '@/shared/ui/Skeleton'
import StatTrio from '@/shared/ui/StatTrio'

import BudgetGauge from './BudgetGauge'
import { budgetTone } from './BudgetMeter'
import SweepSheet from './SweepSheet'

import type { SweepRequest } from './SweepSheet'
import type { Category } from '@/types'

/** A budgeted category this month: its limit in force, what was set, the carry and the spend. */
interface BudgetRow extends Category {
  budget: number
  baseBudget?: number
  carry: number
  spent: number
}

/** Spending under a category with no limit. */
interface UnbudgetedRow {
  name: string
  spent: number
  icon?: string
  color?: string
}

/**
 * The month's budget, in full.
 *
 * The home screen shows one line and one meter; this is where the detail
 * lives. It answers, in order: am I on track, what is about to break, where
 * is the money going, and what am I spending that I never budgeted for.
 *
 * "Spent" is always this month's expenses up to the end of today. Installment
 * plans write every future month's charge at purchase, and those rows are
 * real for available credit but are not money spent - counting them would
 * report a budget blown by a plan that has barely started. See
 * features/transactions/lib/scheduled.ts; this is the same cutoff every other spend surface uses.
 */
/* Whole units. A budget limit is a round number somebody typed - there are
   no centavos in "15,000" - and the two zeroes made the longest string on
   the line the least informative part of it. `fmt` stays for everything
   actually measured, where the centavos are real. */
const _whole = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 })
const fmtWhole = (v: number | null | undefined) =>
  ((v ?? 0) < 0 ? '−' : '') + baseSymbol() + _whole.format(Math.abs(Math.round(v ?? 0)))

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function monthPrefix(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// ── Icons ──────────────────────────────────────────────────────────────────────

// ── Bits ───────────────────────────────────────────────────────────────────────

/* The section heading, the card and the hairline all used to be declared
   here. They are ui/SectionLabel, ui/Card and ui/Divider now - the same three
   shapes this page drew were being redrawn on every other page, each time
   slightly differently. The headings pass their page gutter as layout and
   nothing else. */

/** One budgeted category: how much of its limit is gone, and what is left. */
interface CategoryRowProps {
  cat: BudgetRow
}

function CategoryRow({ cat }: CategoryRowProps) {
  /* A carried overspend can wipe the limit out entirely, and then the old
     `budget > 0 ? … : 0` reported 0% for a category flagged as over. Nothing
     left and money still spent is 100% used and then some. */
  const pct = cat.budget > 0 ? (cat.spent / cat.budget) * 100 : cat.spent > 0 ? 100 : 0
  const { color, textClass } = budgetTone(pct)
  const left = cat.budget - cat.spent

  /* Two states worth marking, and they are not the same news. Over means the
     limit is already gone; near means it will be if nothing changes. The
     percentage beside them says which by colour, but a percentage has to be
     read - a badge on the tile is caught while scanning. Where near starts is
     features/budget/lib/budgetLevels.ts, the same line the meter, the bell and Home use. */
  const level = budgetLevel(cat.spent, cat.budget)
  const over = level === 'over'
  const near = level === 'near'

  /* A link, not a div.
     "108%" is the end of a sentence whose beginning is the list of things you
     actually bought, and this row could only ever show the number. The
     chevron is the same one the account page's sub-rows carry, because it is
     the same promise: there is a screen behind this. */
  return (
    <Link
      to={`/categories/${encodeURIComponent(cat.name)}`}
      data-web-id={`category-${cat.name}`}
      className="block px-4 py-3.5 active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
    >
      <div className="flex items-center gap-3">
        {/* relative, so the badge can hang off the tile's corner. The tile
            keeps aria-hidden; the badge carries its own label, because "!"
            on its own tells a screen reader nothing. */}
        <span className="relative shrink-0">
          <span
            className="cat-tile w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ '--cat-color': cat?.color ?? '#64748b' } as React.CSSProperties}
            aria-hidden="true"
          >
            <CategoryGlyph cat={cat} size={20} emoji="💸" />
          </span>
          {(over || near) && (
            <span
              className={`absolute -top-1 -right-1 w-[17px] h-[17px] rounded-full
                flex items-center justify-center text-11 font-bold leading-none
                text-white ring-2 ring-panel ${over ? 'bg-red-500' : 'bg-amber-500'}`}
              title={over ? 'Over budget' : 'Close to the limit'}
            >
              <span className="sr-only">{over ? 'Over budget' : 'Close to the limit'}</span>
              <span aria-hidden="true">!</span>
            </span>
          )}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-14 font-semibold text-slate-800 dark:text-slate-100 truncate">{cat.name}</p>
          <p className="text-11 text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {fmt(cat.spent)} of {fmt(cat.budget)}
            {/* Where the extra came from, or went. A limit that silently
                differs from the number you typed is the fastest way to make
                a budget feel broken. */}
            {!!cat.carry && (
              <span
                className={
                  cat.carry > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                }
              >
                {' · '}
                {cat.carry > 0 ? '+' : '−'}
                {fmtCompact(Math.abs(cat.carry))} carried
              </span>
            )}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className={`text-14 font-bold tabular-nums ${textClass}`}>{Math.round(pct)}%</p>
          <p className="text-10 tabular-nums mt-0.5 text-slate-500 dark:text-slate-400">
            {left >= 0 ? `${fmtCompact(left)} left` : `${fmtCompact(-left)} over`}
          </p>
        </div>
        <span className="text-slate-300 dark:text-slate-600 shrink-0 -mr-1" aria-hidden="true">
          <IconChevronRight />
        </span>
      </div>

      {/* Each category against its own limit, so the track is full width. */}
      <ProgressBar className="mt-2.5" value={pct} color={color} />
    </Link>
  )
}

/**
 * One category's limit and spend, drawn on a scale shared with every other
 * row.
 *
 * This is the section's whole reason to exist next to "By category" above,
 * which normalises each category to its own limit and answers "which is
 * closest to breaking". Here the track length is the limit itself, so a
 * category with three times the budget gets three times the track - which
 * answers the different question of where the money is actually allocated,
 * and which is impossible to see once every bar is normalised to 100%.
 *
 * It replaced a Recharts grouped bar chart that never did what its own
 * caption claimed. Two <Bar> elements in one chart are laid out side by side
 * within each category band, not overlaid, so the spend bar sat BELOW its
 * limit track rather than on it. Two divs express it exactly, need no
 * library, and let the numbers sit inline instead of behind a hover.
 */
interface AllocationRowProps {
  cat: BudgetRow
  maxLimit: number
}

function AllocationRow({ cat, maxLimit }: AllocationRowProps) {
  /* A carried overspend can wipe the limit out entirely, and then the old
     `budget > 0 ? … : 0` reported 0% for a category flagged as over. Nothing
     left and money still spent is 100% used and then some. */
  const pct = cat.budget > 0 ? (cat.spent / cat.budget) * 100 : cat.spent > 0 ? 100 : 0
  const { color, textClass } = budgetTone(pct)
  const over = cat.spent > cat.budget

  const trackPct = maxLimit > 0 ? (cat.budget / maxLimit) * 100 : 0
  // Spend is measured on the SAME scale as the limit, so when it exceeds the
  // limit the bar simply runs past the end of its own track. That overshoot
  // is the point - a normalised bar can only ever fill up.
  const spentPct = maxLimit > 0 ? (cat.spent / maxLimit) * 100 : 0

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1.5">
        <span className="flex items-center gap-1.5 min-w-0">
          <span className="leading-none shrink-0">
            <CategoryGlyph cat={cat} size={14} emoji="💸" />
          </span>
          <span className="text-12 font-semibold text-slate-700 dark:text-slate-200 truncate">{cat.name}</span>
        </span>
        <span className="text-11 tabular-nums shrink-0 text-slate-500 dark:text-slate-400">
          <span className={`font-semibold ${textClass}`}>{fmtCompact(cat.spent)}</span>
          {' of '}
          {fmtCompact(cat.budget)}
        </span>
      </div>

      {/* The categories against EACH OTHER: the track's own length carries
          the size of the budget, so Food's limit visibly dwarfs Transpo's. */}
      <ProgressBar value={spentPct} scale={trackPct} color={color} marker={over} />
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function Budget() {
  const navigate = useNavigate()
  const back = useBack('/')
  const { accentColor } = useTheme()
  const categories = useLiveQuery(() => db.categories.toArray(), [])
  const transactions = useLiveQuery(() => db.transactions.toArray(), [])

  /* One clock reading for the whole render.

     It was a bare `new Date()`, so it changed identity every render and had
     to be left out of the memos below to keep them from recomputing every
     time - which is how it ended up as two exhaustive-deps warnings. Stable
     now, so it can be listed honestly, and as a bonus the month heading and
     the filter cutoff can no longer straddle midnight. */
  const now = useMemo(() => new Date(), [])
  const monthName = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`
  const { showToast } = useToast()
  const thisMonth = monthKey(now)
  const lastMonth = prevMonth(thisMonth)
  /* "2026-08" is a key, not a sentence. */
  const lastMonthLabel = (() => {
    const [y, m] = lastMonth.split('-').map(Number)
    return y === now.getFullYear() ? MONTHS[m - 1] : `${MONTHS[m - 1]} ${y}`
  })()
  const meta = useLiveQuery(() => db.meta.toArray(), [], [])
  const globalRollover = useMemo(
    () => ((meta ?? []).find(m => m.key === 'budgetRollover')?.value ?? false) as boolean,
    [meta],
  )

  /* Last month's leftovers, and what has been done about them: null while the
     offer is open, 'dismissed' once turned down, 'moved' once the money has
     gone into a goal. The stamp is per month, so dismissing September does not
     silence October. */
  const stampKey = sweptKey(lastMonth)
  const swept = useMemo(() => sweepOutcome((meta ?? []).find(m => m.key === stampKey)?.value), [meta, stampKey])
  const goals = useLiveQuery(() => db.goals.toArray(), [], [])
  const accountRows = useLiveQuery(() => db.accounts.toArray(), [], [])
  const leftovers = useMemo(
    () =>
      sweepable({
        categories: categories ?? [],
        txs: transactions ?? [],
        month: lastMonth,
        globalDefault: globalRollover,
      }),
    [categories, transactions, lastMonth, globalRollover],
  )
  const [sweepOpen, setSweepOpen] = useState(false)
  const [sweeping, setSweeping] = useState(false)

  async function handleSweep({ amount, from, to, goal }: SweepRequest) {
    setSweeping(true)
    try {
      /* postCardPayment is the app's one "move money between two accounts I
         own" writer - one categoryless transfer plus the balance effect, with
         the overdraw check inside the same decision as the write. A sweep is
         exactly that, so it uses it rather than growing a second copy. */
      await postCardPayment({ cardName: to.name, fromName: from.name, amount })
      // Recorded as MOVED, not just handled: nothing may offer these leftovers again.
      await db.meta.put({ key: stampKey, value: SWEPT_MOVED, updatedAt: new Date().toISOString() })
      showToast(`${fmt(amount)} moved to ${goal.name}`)
      setSweepOpen(false)
    } catch (e) {
      console.error('[Budget] sweep failed:', e)
      showToast((e as Error | null)?.message ?? 'Could not move that', 'error')
    } finally {
      setSweeping(false)
    }
  }

  // Same rule as every other spend surface: this month, up to end of today.
  const monthExpenses = useMemo(() => {
    const pfx = monthPrefix(now)
    const cutoff = scheduledCutoff()
    // An installment plan is spent in full the month it was bought (features/transactions/lib/installments).
    return spendingRows(transactions ?? []).filter(
      t => isSpend(t) && txMonthKey(t.date) === pfx && (t.date ?? '') <= cutoff,
    )
  }, [transactions, now])

  const spentByCat = useMemo(() => {
    const m: Record<string, number> = {}
    for (const t of monthExpenses) m[t.category as string] = (m[t.category as string] ?? 0) + txBase(t)
    /* Rounded to the cent: 33.33 + 33.33 + 33.34 adds up to a hair over 100
       in floats, and a budget spent exactly read "₱0.00 over". */
    for (const k of Object.keys(m)) m[k] = roundMoney(m[k])
    return m
  }, [monthExpenses])

  /* Every row's `budget` is the EFFECTIVE limit - what was set, plus whatever
     the category carried in from previous months. The rest of this page and
     both row components read `budget` and know nothing about rollover, which
     is the point: a carried limit is still just a limit. `carry` rides along
     for the one line that explains where it came from. */
  const budgeted = useMemo(
    (): BudgetRow[] =>
      (categories ?? [])
        .filter(isBudgeted)
        .map(c => {
          const { carry, effective } = effectiveLimit({
            cat: c,
            txs: transactions ?? [],
            month: thisMonth,
            globalDefault: globalRollover,
          })
          return { ...c, budget: effective, baseBudget: c.budget, carry, spent: spentByCat[c.name] ?? 0 }
        })
        .sort((a, b) => b.spent / (b.budget || 1) - a.spent / (a.budget || 1)),
    [categories, spentByCat, transactions, thisMonth, globalRollover],
  )

  // Money going somewhere no limit was ever set. Easy to miss, and it is
  // exactly what makes a budget look healthier than the month actually is.
  const unbudgeted = useMemo((): UnbudgetedRow[] => {
    const limited = new Set((categories ?? []).filter(isBudgeted).map(c => c.name))
    const byName = Object.fromEntries((categories ?? []).map(c => [c.name, c]))
    return Object.entries(spentByCat)
      .filter(([name, amt]) => !limited.has(name) && amt > 0)
      .map(([name, amt]) => ({ name, spent: amt, icon: byName[name]?.icon, color: byName[name]?.color }))
      .sort((a, b) => b.spent - a.spent)
  }, [categories, spentByCat])

  const totals = useMemo(() => {
    const budget = budgeted.reduce((s, c) => s + c.budget, 0)
    const spent = budgeted.reduce((s, c) => s + c.spent, 0)
    const other = unbudgeted.reduce((s, c) => s + c.spent, 0)
    return { budget, spent, other, pct: budget > 0 ? (spent / budget) * 100 : 0 }
  }, [budgeted, unbudgeted])

  // Days left counts today, because today's money is still yours to spend.
  const daysLeft = useMemo(() => {
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    return Math.max(1, end - now.getDate() + 1)
  }, [now])

  const remaining = totals.budget - totals.spent
  const perDay = remaining > 0 ? remaining / daysLeft : 0
  const tone = budgetTone(totals.pct, accentColor)

  // The scale for every row: the largest limit OR spend, whichever is bigger.
  // Limits alone would clip the overshoot of whichever category set the
  // scale, which is exactly the category most worth seeing it on.
  const maxLimit = useMemo(() => budgeted.reduce((m, c) => Math.max(m, c.budget ?? 0, c.spent ?? 0), 0), [budgeted])

  const loading = !categories || !transactions

  return (
    <div className="pb-10">
      {/* ── Header ── */}
      {/* Back to wherever you came from - the dashboard card or Settings -
          with a fallback for the case where this page IS the first entry
          (shared/hooks/useBack.ts). The month is the title: "Budget" named the page
          you had just tapped to get to, and the month was a second line
          under it saying the thing the page is actually about. "Edit limits"
          is the way to the limits: this page reports the month, and setting
          the numbers is a different job. */}
      <PageHeader
        title={monthName}
        onBack={back}
        action={
          <Button variant="tint" size="xs" className="shrink-0 px-4" onClick={() => navigate('/settings/budgets')}>
            Edit limits
          </Button>
        }
      />

      {loading ? (
        <div className="px-5 mt-2 flex flex-col gap-7">
          <SkeletonHero />
          <SkeletonList rows={4} />
        </div>
      ) : totals.budget === 0 ? (
        <div>
          {/* The way out stays a <Link>, not a <Button>: it is a route, and a
              button cannot be long-pressed, copied or opened in a new tab.
              Button has no `as` escape hatch the way Card does. */}
          <EmptyState
            art="gauge"
            title="No budgets set"
            body="Give a category a monthly limit and this page starts tracking it against what you actually spend."
            action={
              <Link
                to="/settings/budgets"
                className="inline-block px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-primary
                  press"
              >
                Set a budget
              </Link>
            }
          />
          {/* Kept: it is the only place the month's unbudgeted spend is
              reported while there are no limits to report against. */}
          {unbudgeted.length > 0 && (
            <p className="-mt-6 px-8 text-center text-12 text-slate-500 dark:text-slate-400">
              You have spent {fmt(totals.other)}
              {' this month across'} {unbudgeted.length} categor
              {unbudgeted.length === 1 ? 'y' : 'ies'}.
            </p>
          )}
        </div>
      ) : (
        <>
          {/* ── The month at a glance ── */}
          <section className="px-5">
            {/* The amount, the share and the limit were three stacked lines
                above a horizontal meter - four rows saying one thing. The
                arc holds all of it: the figure sits inside the measurement,
                and the two notes under the ends are the only facts the
                geometry cannot carry.

                leftNote takes the UNCLAMPED percentage on purpose. The fan
                stops at full because there is no more arc to give, so 118%
                has to be said in words or it is not said at all. */}
            <BudgetGauge
              className="mt-1"
              accent={accentColor}
              pct={totals.pct}
              amount={fmt(totals.spent)}
              leftNote={`${Math.round(totals.pct)}% spent`}
              rightNote={`${fmtWhole(totals.budget)} limit`}
            />

            {/* Centred. Left-aligned they hung off the left edge of three
                invisible columns under a symmetrical arc, so the row read as
                three separate facts rather than one strip belonging to the
                gauge above it. */}
            {/* The shape every page's stat row now uses - see ui/StatTrio.
                "A day" is the number that actually changes behaviour: what
                today's share of what is left looks like. */}
            <StatTrio
              className="mt-5"
              items={[
                {
                  label: remaining >= 0 ? 'Remaining' : 'Over by',
                  value: fmtCompact(Math.abs(remaining)),
                  tone: tone.textClass,
                },
                { label: 'Days left', value: daysLeft },
                { label: 'A day', value: remaining > 0 ? fmtCompact(perDay) : '—' },
              ]}
            />
          </section>

          {/* The "what is breaking" card was here. It named the categories
              that were over or near, three rows above the list that names
              them again with their numbers - so the same news twice, and the
              card could only ever say one of the two states because it chose
              between over and near.

              The warning is on the row it is about now: a badge on the
              category's own tile. Nothing is lost, because the list is
              already sorted closest-to-limit first, so what is breaking is
              still what you see first. */}

          {/* Below the gauge, never above it.
 
              The gauge is what the page is FOR - this month, at a glance -
              and an offer about last month standing in front of it makes the
              first thing you see a question rather than an answer. It reads
              correctly here: this is the month, and here is a loose end from
              the one before. */}
          {/* Dismissing QUIETENS this, it does not delete it.
 
              The first version stamped the month and the offer was gone for
              good - which is wrong twice over: the money is still sitting
              there whether or not you wanted to be asked today, and a control
              with no way back is a trap. So a dismissed month collapses to one
              line that still opens the sheet.

              Only a DISMISSED month, though. Moving the money wrote the same
              stamp, so this line went on offering to keep what had already
              gone into a goal, and a second tap moved it again. A moved month
              shows nothing: there is nothing left to keep.
 
              A rolling category is deliberately absent from `leftovers` - its
              leftover has already been kept, and sweeping it would move the
              same money twice. See features/budget/lib/rollover.ts. */}
          {leftovers.total > 0 && swept === SWEPT_DISMISSED && (
            <div className="px-5 mt-6">
              <button
                type="button"
                onClick={() => setSweepOpen(true)}
                className="w-full flex items-baseline justify-between gap-3 py-1 text-left
                  active:opacity-70 transition-opacity"
              >
                <span className="text-12 text-slate-400 dark:text-slate-500">
                  {fmt(leftovers.total)} unspent last month
                </span>
                <span className="text-12 font-semibold text-primary shrink-0">Keep it</span>
              </button>
            </div>
          )}

          {leftovers.total > 0 && swept === null && (
            <div className="px-5 mt-6">
              <Card padding="md">
                <p className="text-14 font-semibold text-slate-800 dark:text-white">
                  You did not spend {fmt(leftovers.total)} last month
                </p>
                <p className="mt-1 text-12 leading-snug text-slate-500 dark:text-slate-400">
                  Move it into a goal and it stops being this month&apos;s spending.
                </p>
                <div className="mt-3 flex gap-2.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      db.meta.put({
                        key: stampKey,
                        value: SWEPT_DISMISSED,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                  >
                    Dismiss
                  </Button>
                  <Button size="sm" className="flex-[1.6]" onClick={() => setSweepOpen(true)}>
                    Keep it
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {/* ── Spent against each limit ── */}
          <section className="mt-7">
            <SectionLabel inset="gutter" gap="loose">
              By category
            </SectionLabel>
            <div className="px-5">
              <Card clip>
                {budgeted.map((cat, i) => (
                  <div key={cat.id ?? cat.name}>
                    <CategoryRow cat={cat} />
                    {i < budgeted.length - 1 && <Divider inset="row" />}
                  </div>
                ))}
              </Card>
            </div>
          </section>

          {/* ── Every limit on one scale ── */}
          {budgeted.length > 1 && (
            <section className="mt-7">
              <SectionLabel inset="gutter" gap="loose">
                Where the budget goes
              </SectionLabel>
              <div className="px-5">
                <Card clip padding="md">
                  <div className="flex flex-col gap-4">
                    {budgeted.map(cat => (
                      <AllocationRow key={cat.id ?? cat.name} cat={cat} maxLimit={maxLimit} />
                    ))}
                  </div>
                </Card>
              </div>
            </section>
          )}

          {/* ── Spending with no limit against it ── */}
          {unbudgeted.length > 0 && (
            <section className="mt-7">
              <SectionLabel inset="gutter" gap="loose">
                Unbudgeted · {fmtCompact(totals.other)}
              </SectionLabel>
              <div className="px-5">
                <Card clip>
                  {unbudgeted.slice(0, 8).map((c, i) => (
                    <div key={c.name}>
                      {/* Tappable for the same reason the budgeted rows are:
                          a category with no limit still has a history, and
                          this is often where you go to find out whether it
                          needs one. */}
                      <Link
                        to={`/categories/${encodeURIComponent(c.name)}`}
                        data-web-id={`category-${c.name}`}
                        className="flex items-center gap-3 px-4 py-3
                          active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
                      >
                        <span
                          className="cat-tile w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{ '--cat-color': c?.color ?? '#64748b' } as React.CSSProperties}
                          aria-hidden="true"
                        >
                          <CategoryGlyph cat={c} size={18} emoji="💸" />
                        </span>
                        <p className="flex-1 min-w-0 text-14 font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {c.name}
                        </p>
                        <p className="text-14 font-bold tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                          {fmt(c.spent)}
                        </p>
                        <span className="text-slate-300 dark:text-slate-600 shrink-0 -mr-1" aria-hidden="true">
                          <IconChevronRight />
                        </span>
                      </Link>
                      {i < Math.min(unbudgeted.length, 8) - 1 && <Divider inset="row" />}
                    </div>
                  ))}
                </Card>
                {/* No "Set limits in Settings" link. It pointed at the settings
                    index, from a page that now carries "Edit limits" in its own
                    header - a second, vaguer route to the screen already one tap
                    away above. */}
              </div>
            </section>
          )}
        </>
      )}
      <SweepSheet
        open={sweepOpen}
        onClose={() => setSweepOpen(false)}
        rows={leftovers.rows}
        total={leftovers.total}
        monthLabel={lastMonthLabel}
        goals={goals}
        accounts={accountRows}
        onSweep={handleSweep}
        saving={sweeping}
      />
    </div>
  )
}
