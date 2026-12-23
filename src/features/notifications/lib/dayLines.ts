import type { NotificationRow } from '@/types'

/** A line of the list: one notification, or a day's badges and milestones together. */
export interface FeedLine extends NotificationRow {
  /** Every notification the line stands for: its own id, or all of theirs. */
  ids: string[]
}

const EARNED = new Set(['badge', 'milestone'])
/** "Comma club" out of "New badge: Comma club". */
const nameOf = (title: string) => title.replace(/^(New badge|Milestone):\s*/, '')

/** "A and B", "A, B and C", then "A, B and 8 more": two names are enough to know which day it was. */
export function namesOf(names: string[]): string {
  if (names.length < 2) return names[0] ?? ''
  if (names.length > 3) return `${names[0]}, ${names[1]} and ${names.length - 2} more`
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * A day's notifications, with what was earned that day on one line.
 *
 * One good day can bring ten of them - a streak, a hundred entries and a new
 * net worth land together - and ten rows of good news pushed the card that
 * was overdue off the screen. One is left as it is; two or more become "10
 * badges and milestones", where the latest of them was.
 *
 * Only how the list draws them. Every badge is still a notification of its
 * own underneath, so the bell counts them and reading the line reads them all.
 *
 * @param items  one day's, newest first (groupByDay)
 */
export function dayLines(items: NotificationRow[]): FeedLine[] {
  const earned = items.filter(n => EARNED.has(n.kind))
  if (earned.length < 2) return items.map(n => ({ ...n, ids: [n.id] }))

  const badges = earned.filter(n => n.kind === 'badge').length
  // Short enough for one line beside a time: how many of each is on the page it opens.
  const what = badges === earned.length ? 'new badges' : badges ? 'badges and milestones' : 'milestones reached'
  const together: FeedLine = {
    ...earned[0],
    // Keyed by the oldest, which stays put as the day brings more.
    id: `earned:${earned[earned.length - 1].id}`,
    ids: earned.map(n => n.id),
    kind: badges ? 'badge' : 'milestone',
    title: `${earned.length} ${what}`,
    body: namesOf(earned.map(n => nameOf(n.title))),
    url: `/achievements?tab=${badges ? 'badges' : 'milestones'}`,
  }
  const out: FeedLine[] = []
  for (const n of items) {
    if (!EARNED.has(n.kind)) out.push({ ...n, ids: [n.id] })
    else if (n === earned[0]) out.push(together)
  }
  return out
}

/** The newest `most` lines, still under their days; a day there is no room for is left out. */
export function newestLines(
  days: Array<{ heading: string; items: NotificationRow[] }>,
  most: number,
): Array<{ heading: string; lines: FeedLine[] }> {
  const out: Array<{ heading: string; lines: FeedLine[] }> = []
  let room = most
  for (const day of days) {
    if (room <= 0) break
    const lines = dayLines(day.items).slice(0, room)
    room -= lines.length
    if (lines.length) out.push({ heading: day.heading, lines })
  }
  return out
}
