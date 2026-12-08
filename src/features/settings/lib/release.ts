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
export const RELEASE_DATE = '2026-12-08'

export interface ReleaseNote {
  /** a name What's New draws a glyph for */
  icon: string
  title: string
  /** one sentence, two at most */
  desc: string
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    icon: 'sparkle',
    title: 'Taps that answer',
    desc: 'Buttons, rows and links answer your tap the same way everywhere.',
  },
  {
    icon: 'wallet',
    title: 'One green for money in',
    desc: 'Money coming in is the same shade of green across the app.',
  },
  {
    icon: 'receipt',
    title: 'Spinners that turn',
    desc: 'The backup and report spinners turn properly while a file is prepared.',
  },
  {
    icon: 'motion',
    title: 'Calmer with Reduce motion',
    desc: "Your phone's Reduce motion now also calms the header, the delete bin and loading shimmer.",
  },
  {
    icon: 'phone',
    title: 'A quicker first open',
    desc: 'The app opens faster on a first visit.',
  },
]
