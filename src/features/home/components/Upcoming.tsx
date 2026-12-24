import { useNavigate } from 'react-router-dom'

import { BrandSquare } from '@/features/accounts/components/HoldingTile'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { WINDOW_DAYS } from '@/features/payday/lib/payPeriod'
import BillMark from '@/features/recurring/components/BillMark'
import { IconCardUI, IconWarning } from '@/shared/components/Icons'
import { onDay } from '@/shared/lib/dayWords'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import { DEFAULT_ACCENT } from '@/shared/lib/tones'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import ListRow from '@/shared/ui/ListRow'
import SectionHeading from '@/shared/ui/SectionHeading'

import type { buildForecast, ForecastEvent } from '@/features/insights/lib/forecast'
import type { Account, Category } from '@/types'

/** One row of what lands next, as toUpcomingItem maps a forecast event. */
export interface UpcomingItem {
  key: string
  date: Date
  name: string
  amount: number
  sign: 1 | -1
  to: string | null
  /** Which badge it wears: on Recurring, found pay, or a one-off due date. */
  kind: 'learned' | 'recurring' | 'statement'
  counted: boolean
  meta: string
  icon: React.ReactNode
  /** The brand's own mark, where there is one. */
  mark?: React.ReactNode
  color: string | null
  /** Replaces the date word: "Overdue", "Not marked yet". */
  status?: string
  late?: boolean
}

/**
 * A forecast event, as the row below draws it - one mapping for Home and the
 * Forecast page, so an item looks the same in both.
 *
 * @param e
 * @param catMap       categories by name
 * @param acctByName   accounts by name
 */
export function toUpcomingItem(
  e: ForecastEvent,
  catMap: Record<string, Category>,
  acctByName: Record<string, Account>,
): UpcomingItem {
  const common = {
    key: e.key,
    date: e.date,
    name: e.name,
    amount: e.amount,
    sign: e.sign,
    // Found pay repeats too, but it is not on Recurring: its own badge says so.
    to: e.to,
    kind: e.learned ? 'learned' : e.repeats ? 'recurring' : 'statement',
    counted: e.counted,
  } as const
  if (e.kind === 'bill' || e.kind === 'income') {
    const cat = e.category ? catMap[e.category] : null
    return {
      ...common,
      // Found pay says it is your usual pay, read off the history; the rest, where it lands.
      meta: e.learned ? 'Usual pay' : (e.account ?? ''),
      icon: <CategoryGlyph cat={cat} size={17} emoji="🔁" />,
      /* The brand's own logo where there is one - the same mark the
         Recurring list and the item's page draw. BillMark falls back to the
         tile above for a name it has no art for. */
      mark: <BillMark name={e.name} cat={cat} size={20} boxClass="w-10 h-10 rounded-2xl" />,
      color: cat?.color ?? null,
      ...(e.overdue
        ? e.kind === 'income'
          ? { status: e.learned ? 'Not in yet' : 'Not marked yet', late: false }
          : { status: 'Overdue', late: true }
        : {}),
    }
  }
  if (e.kind === 'card') {
    return {
      ...common,
      // Not "Already counted": a plan for the payday can leave half of it for the next one.
      meta: 'Card statement',
      icon: <IconCardUI size={17} />,
      color: acctByName[e.name]?.color ?? null,
      ...(e.overdue ? { status: 'Overdue', late: true } : {}),
    }
  }
  if (e.kind === 'loan') {
    const acct = acctByName[e.name]
    return {
      ...common,
      meta: 'Loan payment',
      icon: <CategoryGlyph cat={{ name: 'Loan payment', color: acct?.color }} size={17} />,
      /* The lender's mark, as the loan's row on the Recurring page has it. */
      mark: acct ? <BrandSquare acct={acct} size={40} className="rounded-2xl" /> : undefined,
      color: acct?.color ?? null,
      ...(e.overdue ? { status: 'Overdue', late: true } : {}),
    }
  }
  return {
    ...common,
    meta: 'You owe',
    icon: <CategoryGlyph cat={{ name: 'Debt Payment' }} size={17} />,
    color: null,
    ...(e.overdue ? { status: 'Overdue', late: true } : {}),
  }
}

// ── Next 30 days ───────────────────────────────────────────────────────────────

/**
 * "Tomorrow", "Today", or a date. Relative wording only where it is genuinely
 * more useful than the date itself - past three days out, "in 5 days" is more
 * arithmetic than "Sep 15".
 */
export function fmtUpcoming(date: Date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const days = Math.round((d.getTime() - today.getTime()) / 864e5)
  if (days < 0) return 'Overdue'
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days <= 6) return d.toLocaleDateString('en-PH', { weekday: 'long' })
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

/** Circular arrows: this charge comes back every month. */
export function IconRepeatBadge() {
  return (
    <svg
      width="9"
      height="9"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 11a9 9 0 0 1 15-5l3 3M21 13a9 9 0 0 1-15 5l-3-3" />
      <path d="M21 3v6h-6M3 21v-6h6" />
    </svg>
  )
}

/** A clock: pay read off your history, not set up on Recurring. */
export function IconHistoryBadge() {
  return (
    <svg
      width="9"
      height="9"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

/** A calendar leaf: this one falls due on a date rather than repeating. */
export function IconDueBadge() {
  return (
    <svg
      width="9"
      height="9"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  )
}

/**
 * One committed-but-not-yet-real movement.
 *
 * Same metrics as TxRow - 40px icon, same paddings, same type scale - so it
 * reads as the same kind of object. What differs is the weight: the name is
 * slate-600 where a real transaction is slate-800, and the amount is neutral
 * rather than red or green, because nothing has moved yet. Colouring an
 * unspent peso red would be the same lie as counting it.
 *
 * The fade is done with muted COLOURS rather than a container opacity on
 * purpose. `opacity-60` over white drops slate-800 to about 4.3:1, under the
 * 4.5:1 floor; slate-600 and slate-500 are 7.6:1 and 4.8:1 and look just as
 * recessive next to full-strength rows.
 *
 * `sign` is +1 for money coming in (a payday) and -1 otherwise. `status`
 * replaces the date word when the item has one of its own - "Overdue" for a
 * bill that should have posted, "Not marked yet" for pay that has not.
 */
export interface UpcomingRowProps {
  item: UpcomingItem
  isLast: boolean
}

export function UpcomingRow({ item, isLast }: UpcomingRowProps) {
  const navigate = useNavigate()
  const status = item.status ?? fmtUpcoming(item.date)
  const late = item.status ? item.late : status === 'Overdue'
  return (
    <ListRow
      onClick={() => item.to && navigate(item.to)}
      tone="quiet"
      tile={
        <span className="relative">
          {/* The brand's mark where the item carries one, the tinted tile
              otherwise. The fade lives out here rather than on either one,
              because BillMark sets its own inline opacity and a utility class
              underneath it would never apply. */}
          {item.mark ? (
            <span className="block opacity-70" aria-hidden="true">
              {item.mark}
            </span>
          ) : (
            <span
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-base opacity-70"
              style={{ backgroundColor: (item.color ?? DEFAULT_ACCENT) + '18' }}
              aria-hidden="true"
            >
              {item.icon}
            </span>
          )}
          {/* Bottom-right, overlapping the corner, ringed in the row's own
              background so it reads as punched out rather than stuck on. The
              ring colour lives in index.css next to the .card rules it is
              derived from - see .upcoming-badge. */}
          <span className="upcoming-badge absolute -bottom-0.5 -right-0.5 w-[15px] h-[15px] rounded-full flex items-center justify-center">
            {item.kind === 'recurring' ? (
              <IconRepeatBadge />
            ) : item.kind === 'learned' ? (
              <IconHistoryBadge />
            ) : (
              <IconDueBadge />
            )}
          </span>
        </span>
      }
      title={item.name}
      cut="middle"
      sub={
        <>
          <span className={late ? 'text-red-500 dark:text-red-400 font-semibold' : ''}>{status}</span>
          {item.meta ? ` · ${item.meta}` : ''}
        </>
      }
      value={`${item.sign > 0 ? '+' : '−'}${fmt(item.amount)}`}
      valueTone="quiet"
      line={!isLast}
    />
  )
}

/**
 * What the next month holds: the next few things that land, and a word when
 * the money is heading for less than nothing.
 *
 * The figure that used to head it is the page's own card now
 * (features/payday/components/LeftToSpendCard.tsx). What is left here is what
 * that number cannot say, because it stops at the next payday: that the month
 * after it does not add up. The whole walk is a tap away on the Forecast page.
 *
 * Without a payday on the Recurring list the forecast is guessing, so it
 * says so and offers the one thing that fixes it.
 */
export interface UpcomingSectionProps {
  forecast: ReturnType<typeof buildForecast> | null | undefined
  items: UpcomingItem[]
}

export default function UpcomingSection({ forecast, items }: UpcomingSectionProps) {
  const navigate = useNavigate()
  if (!forecast) return null
  const noIncome = !forecast.hasIncome
  const short = forecast.firstNegative
  // Under the floor before payday, which the floor was set to be told about.
  const day0 = forecast.days[0]?.date
  const windowEnd =
    forecast.payday ?? (day0 ? new Date(day0.getFullYear(), day0.getMonth(), day0.getDate() + WINDOW_DAYS) : null)
  const under =
    !short &&
    forecast.floor > 0 &&
    forecast.firstBelowFloor &&
    (!windowEnd || forecast.firstBelowFloor.date < windowEnd)
      ? forecast.firstBelowFloor
      : null
  const warning = short
    ? `Runs short ${onDay(short.date)}`
    : under
      ? under.iso === forecast.days[0]?.iso
        ? `Below your ${fmtCompact(forecast.floor)} floor`
        : `Dips below your ${fmtCompact(forecast.floor)} floor ${onDay(under.date)}`
      : null
  const above = !!warning || noIncome
  // A card with nothing in it is not drawn: a new ledger that has set its payday has nothing due yet.
  if (!above && items.length === 0) return null

  return (
    <section className="px-5 mt-8">
      <SectionHeading inset="none" gap="none" actionLabel="Forecast" actionTo="/insights/forecast">
        Next 30 days
      </SectionHeading>
      <Card clip className="mt-3">
        {warning && (
          <ListRow
            onClick={() => navigate('/insights/forecast')}
            icon={
              <span className={short ? 'text-red-500 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}>
                <IconWarning size={18} />
              </span>
            }
            title={warning}
            opens
          />
        )}
        {warning && noIncome && <Divider inset="icon" />}
        {noIncome && (
          <ListRow
            onClick={() => navigate('/recurring/new?type=income')}
            tone="accent"
            title="Add your payday to see what’s ahead"
            titleLines="all"
          />
        )}
        {above && items.length > 0 && <Divider />}
        {items.map((item, i) => (
          <UpcomingRow key={item.key} item={item} isLast={i === items.length - 1} />
        ))}
      </Card>
    </section>
  )
}
