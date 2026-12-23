import BillMark from '@/features/recurring/components/BillMark'
import { FREQ_SHORT, dueStatus, DUE_TONE } from '@/features/recurring/lib/recurring'
import { isIncomeRecurring, isTransferRecurring } from '@/features/recurring/lib/recurringWrite'
import { IconChevronRight } from '@/shared/components/Icons'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import Divider from '@/shared/ui/Divider'
import MiddleTruncate from '@/shared/ui/MiddleTruncate'

import type { EnrichedRecurring } from '@/features/recurring/lib/recurringList'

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

export default function BillRow({ rec, onOpen, isLast }: BillRowProps) {
  const income = isIncomeRecurring(rec)
  /* A transfer is not owed to anyone, so a late one is "not moved yet" in
     amber rather than overdue in red, and its line says where it goes. */
  const transfer = isTransferRecurring(rec)
  const where = transfer ? `${rec.account} to ${rec.toAccount ?? '?'}` : rec.account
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
          transfer={transfer}
          size={20}
          dim={dim}
          boxClass="w-10 h-10 rounded-2xl"
        />

        {/* Two lines, each sharing its own width: a long amount shortens the
            name beside it, and not the date and account under that. */}
        <span className="flex-1 min-w-0">
          <span className="flex items-baseline justify-between gap-3 text-14 font-semibold">
            <MiddleTruncate
              text={rec.name}
              className={`min-w-0 ${dim ? 'text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-white'}`}
            />
            <span
              className={`shrink-0 tabular-nums ${
                dim
                  ? 'text-slate-400 dark:text-slate-500'
                  : income
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-800 dark:text-white'
              }`}
            >
              {income ? '+' : ''}
              {fmt(rec.amount, currencyOfAccountName(rec.account))}
            </span>
          </span>
          <span className="flex items-baseline justify-between gap-3 mt-0.5 text-11">
            <span className="min-w-0 truncate">
              {/* Paused replaces the date rather than sitting beside it. A
                  paused bill's "next" date is not going to happen, and showing
                  one anyway is the kind of detail that quietly misleads. */}
              {dim ? (
                <span className="text-slate-500 dark:text-slate-400">{where} · Paused</span>
              ) : (
                <>
                  <span
                    className={
                      income
                        ? 'text-slate-500 dark:text-slate-400'
                        : transfer && due?.tone === 'late'
                          ? DUE_TONE.soon
                          : (DUE_TONE[due?.tone as keyof typeof DUE_TONE] ?? 'text-slate-500 dark:text-slate-400')
                    }
                  >
                    {income && due?.tone === 'late' && due.days < 0
                      ? 'Not marked yet'
                      : transfer && due?.tone === 'late' && due.days < 0
                        ? 'Not moved yet'
                        : (due?.when ?? 'No date')}
                  </span>
                  {/* The account, and not the frequency: "Monthly" would say
                      again what the /mo beside it does. */}
                  <span className="text-slate-500 dark:text-slate-400">
                    {' · '}
                    {where}
                  </span>
                </>
              )}
            </span>
            <span className="shrink-0 text-slate-400 dark:text-slate-500">
              /{FREQ_SHORT[rec.frequency] ?? rec.frequency}
            </span>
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
