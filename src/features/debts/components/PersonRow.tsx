import { personLine } from '@/features/debts/lib/personLine'
import { DUE_TONE } from '@/features/recurring/lib/recurring'
import { fmt } from '@/shared/lib/money/money'
import ListRow from '@/shared/ui/ListRow'

import { getInitials, getAvatarColor } from './Shared'

import type { PersonGroup } from '@/features/logging/lib/people'
import type { Debt } from '@/types'

/**
 * One person, and what they come to.
 *
 * ── One number, not one row per loan ──
 *
 * The card this replaces showed a single debt. That is right for "I lent Gelo
 * 5,000 in March" and wrong the moment somebody recurs: a subscription shared
 * with two friends made twenty-four cards a year, each chased on its own.
 *
 * So a person is the unit now, and their balance is one signed figure. The
 * sign does the work the two sections used to - positive is owed to you,
 * negative is owed by you - which also means an early payment has somewhere to
 * live. Nothing needed a new state; see features/logging/lib/people.ts.
 *
 * Under the name is what it is for and when it is due (debts/lib/personLine),
 * which is what a list of people you owe is opened to find out. Which way the
 * money goes is under the amount it belongs to.
 *
 * ── Square is not the same as empty ──
 *
 * Somebody at zero still gets a row, greyed, saying so. They are a person you
 * have history with, and a list that drops them the moment the last peso lands
 * makes "did I record that?" unanswerable without going to look.
 */
export interface PersonRowProps {
  person: PersonGroup<Debt>
  onOpen: (person: PersonGroup<Debt>) => void
}

export default function PersonRow({ person, onOpen }: PersonRowProps) {
  const owed = person.net > 0.005
  const ahead = person.net < -0.005
  const square = !owed && !ahead
  const line = personLine(person)

  return (
    <ListRow
      onClick={() => onOpen(person)}
      data-web-id={`person-${person.key}`}
      tile={
        <span
          className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center
            text-12 font-bold text-white ${square ? 'opacity-50' : ''}`}
          style={{ background: getAvatarColor(person.label) }}
          aria-hidden="true"
        >
          {getInitials(person.label)}
        </span>
      }
      title={person.label}
      value={square ? '—' : fmt(Math.abs(person.net))}
      valueTone={owed ? 'in' : ahead ? 'out' : 'quiet'}
      subLines={square ? 1 : 'all'}
      sub={
        square ? (
          `All square · ${person.rows.length} ${person.rows.length === 1 ? 'entry' : 'entries'}`
        ) : (
          /* Side by side where both fit, and the date under it where they do
             not: squeezed onto one line at 320px, what it was for was gone.
             Each part carries its own dot, and the one that starts a line hangs
             off the left edge, out of sight. */
          <span className="block overflow-hidden">
            <span className="flex flex-wrap -ml-3">
              {[line.what, line.due].map(
                (words, i) =>
                  words && (
                    <span
                      key={i}
                      className={`relative min-w-0 max-w-full truncate pl-3 before:absolute before:left-1 before:font-normal before:text-slate-500 dark:before:text-slate-400 before:content-['·'] ${
                        i === 1 && line.tone !== 'calm' ? DUE_TONE[line.tone] : ''
                      }`}
                    >
                      {words}
                    </span>
                  ),
              )}
            </span>
          </span>
        )
      }
      /* Not "Paid ahead": below zero is anything you owe them, which is almost
         always a plain debt. Their page says the same. */
      note={square ? undefined : owed ? 'Owes you' : 'You owe'}
      opens
    />
  )
}
