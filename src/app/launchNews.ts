/**
 * What Spendr has to say as it opens: that the year's Wrapped is ready, or
 * what changed in this version. One of them at most each time the app opens,
 * so nobody closes one card to find another behind it.
 *
 * The year goes first: it is news for two weeks, and What's New waits for as
 * long as it has to. It is only said on Home, which is where it is waited
 * for; a page opened from a notification or a shortcut is somebody on their
 * way to something.
 */
export type LaunchNews = 'year' | 'whats-new' | null

export interface LaunchNewsInput {
  /** something was already said since the app opened */
  said: boolean
  onHome: boolean
  /** the year's Wrapped is out and not seen here yet; undefined while that is being read */
  yearDue: boolean | undefined
  /** this version's notes are not seen here yet; undefined while that is being read */
  notesDue: boolean | undefined
}

export function pickLaunchNews({ said, onHome, yearDue, notesDue }: LaunchNewsInput): LaunchNews {
  if (said) return null
  if (onHome) {
    // Still reading: wait, rather than show the notes and swap them for the year.
    if (yearDue === undefined) return null
    if (yearDue) return 'year'
  }
  return notesDue ? 'whats-new' : null
}
