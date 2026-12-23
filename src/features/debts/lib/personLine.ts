import { isSettled, personKey } from '@/features/logging/lib/people'
import { parseDateLocal } from '@/features/recurring/lib/recurring'
import { dayName, dueWords, inSentence } from '@/shared/lib/dayWords'

import type { PersonGroup } from '@/features/logging/lib/people'
import type { Debt } from '@/types'

/**
 * What a debt was for, or null when nobody said.
 *
 * The form keeps it as the note; a shared bill or expense writes the bill's
 * name there. Older rows have it as the debt's own name - unless that is just
 * the person again, which says nothing their row does not already.
 */
export function whatFor(debt: Partial<Debt>): string | null {
  const words = (debt.notes || debt.name || '').trim()
  return words && words.toLowerCase() !== personKey(debt) ? words : null
}

/** The line under a person's name: what the money is for, and when it is due. */
export interface PersonLine {
  /** "Concert ticket", "3 debts", or "Since Dec 11" when nothing was noted. */
  what: string | null
  /** "Due Dec 28", "8 days overdue", or of several "Next due Dec 28", "1 overdue". */
  due: string | null
  /** How much attention the date wants: red, amber or none. */
  tone: 'late' | 'soon' | 'calm'
}

/** Days ahead that count as soon, as the page's "This week" does. */
const SOON_DAYS = 7

/**
 * One person's open debts in a line.
 *
 * With one, it is that debt. With several, how many, and the date that comes
 * first - or how many are already late, since "8 days overdue" would read as
 * all of them.
 */
export function personLine(person: Pick<PersonGroup<Debt>, 'rows'>, now: Date = new Date()): PersonLine {
  const open = person.rows.filter(d => !isSettled(d))
  const dues = open
    .map(d => parseDateLocal(d.dueDate))
    .filter((d): d is Date => d != null)
    .sort((a, b) => a.getTime() - b.getTime())
    .map(d => dueWords(d, now))
  const next = dues[0]
  const late = dues.filter(d => d.late).length
  const several = open.length > 1

  let what: string | null = null
  if (several) what = `${open.length} debts`
  else if (open.length) {
    const since = open[0].createdAt ? new Date(open[0].createdAt) : null
    const day = since ? dayName(since, now) : ''
    // "Since today", but "Since Dec 11": only the words lose their capital.
    what = whatFor(open[0]) ?? (day && !next ? `Since ${day === 'Today' ? 'today' : day}` : null)
  }

  return {
    what,
    due: !next ? null : !several ? next.text : late ? `${late} overdue` : `Next ${inSentence(next.text)}`,
    tone: !next ? 'calm' : next.late ? 'late' : next.days <= SOON_DAYS ? 'soon' : 'calm',
  }
}

/**
 * Where you stand with everyone, in words rather than a sign: "Net position,
 * −₱3,200, against you" took three readings to say you owe ₱3,200.
 */
export function standing(
  net: number,
  people: ReadonlyArray<Pick<PersonGroup, 'net' | 'label'>>,
): { label: string; sub: string } {
  const live = people.filter(p => Math.abs(p.net) > 0.005)
  return {
    label: net > 0.005 ? 'Owed to you overall' : net < -0.005 ? 'You owe overall' : 'Overall',
    sub: !live.length ? 'All square' : live.length === 1 ? `With ${live[0].label}` : `Across ${live.length} people`,
  }
}
