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
export const RELEASE_DATE = '2026-12-23'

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
    title: 'Long names fit',
    desc: 'On the computer, a long name in a table is shortened in the middle, so you still see how it ends. Nothing runs over the next column.',
  },
  {
    icon: 'settings',
    title: 'A new limit counts from now',
    desc: 'With budgets that carry over, changing a limit no longer changes what past months left you.',
  },
  {
    icon: 'sparkle',
    title: 'Charts that glide',
    desc: 'Change the dates on a balance, net worth or forecast chart and the line moves there instead of starting over.',
  },
  {
    icon: 'settings',
    title: 'Steadier pop-ups on the phone',
    desc: 'Two quick taps on Save count once, what you typed stays when a sync lands, and Back closes the pop-up you are in.',
  },
  {
    icon: 'settings',
    title: 'Figures put right',
    desc: 'Fixed totals for refunds, installments, split amounts and bills in dollars, and goals marked overdue too early.',
  },
  {
    icon: 'settings',
    title: 'Deleted stays deleted',
    desc: 'A goal you delete no longer comes back after a sync, and your theme and accent colour stay as you set them.',
  },
]
