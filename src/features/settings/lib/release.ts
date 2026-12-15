import { version } from '../../../../package.json'

/**
 * This release: its version and what is new in it, told from your side of
 * the screen - what is different when you open the app - rather than the
 * code's.
 *
 * ── One version, one place ──
 *
 * It was three numbers for one app: package.json said 0.5.0, What's New said
 * 0.5.0 and the Settings footer said 0.4.0, because each was typed by hand.
 * package.json is the one the crash log already reads, so it is the one:
 * bump it, and What's New, the footer and the changelog all follow.
 *
 * ── Small on purpose ──
 *
 * What's New is on the first screen of the app, so it imports only this.
 * The full history is features/settings/lib/changelog.ts, which only the changelog page loads.
 */
export const APP_VERSION = version

/** When this release went out, 'YYYY-MM-DD'. */
export const RELEASE_DATE = '2026-12-15'

export interface ReleaseNote {
  /** a name What's New draws a glyph for */
  icon: string
  title: string
  /** one sentence, two at most */
  desc: string
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    icon: 'transfer',
    title: 'Recurring transfers',
    desc: 'Move a set amount between your accounts on a schedule, like savings every payday. Spendr reminds you on the day, and one tap moves it.',
  },
  {
    icon: 'bell',
    title: 'Several on one day, one reminder',
    desc: 'Transfers due on the same day come as one reminder. Change the amount this time, skip one, or move them all.',
  },
  {
    icon: 'settings',
    title: 'Twice a month, your days',
    desc: 'Twice a month now asks which two days, so pay on the 10th and 25th lands where it should.',
  },
]
