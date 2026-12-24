import BillMark from '@/features/recurring/components/BillMark'
import { FREQ_SHORT, dueStatus, DUE_TONE } from '@/features/recurring/lib/recurring'
import { isIncomeRecurring, isTransferRecurring } from '@/features/recurring/lib/recurringWrite'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import ListRow from '@/shared/ui/ListRow'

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
    <ListRow
      onClick={() => onOpen(rec)}
      data-web-id={`recurring-${rec.id}`}
      /* The brand's own mark when the name is one we know, the category tile
         when it is not. */
      tile={
        <BillMark
          name={rec.name}
          cat={rec._cat}
          transfer={transfer}
          size={20}
          dim={dim}
          boxClass="w-10 h-10 rounded-2xl"
        />
      }
      title={rec.name}
      cut="middle"
      tone={dim ? 'quiet' : 'plain'}
      value={`${income ? '+' : ''}${fmt(rec.amount, currencyOfAccountName(rec.account))}`}
      valueTone={dim ? 'quiet' : income ? 'in' : 'plain'}
      sub={
        /* Paused replaces the date rather than sitting beside it. A paused
           bill's "next" date is not going to happen, and showing one anyway is
           the kind of detail that quietly misleads. */
        dim ? (
          `${where} · Paused`
        ) : (
          <>
            <span
              className={
                income
                  ? undefined
                  : transfer && due?.tone === 'late'
                    ? DUE_TONE.soon
                    : DUE_TONE[due?.tone as keyof typeof DUE_TONE]
              }
            >
              {income && due?.tone === 'late' && due.days < 0
                ? 'Not marked yet'
                : transfer && due?.tone === 'late' && due.days < 0
                  ? 'Not moved yet'
                  : (due?.when ?? 'No date')}
            </span>
            {/* The account, and not the frequency: "Monthly" would say again
                what the /mo beside it does. */}
            {` · ${where}`}
          </>
        )
      }
      note={`/${FREQ_SHORT[rec.frequency] ?? rec.frequency}`}
      opens
      line={!isLast}
    />
  )
}
