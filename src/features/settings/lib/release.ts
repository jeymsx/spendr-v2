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

export type ReleaseKind = 'new' | 'improved' | 'fixed'

/** The word each kind is labelled with, in What's New and the changelog. */
export const KIND_LABEL: Record<ReleaseKind, string> = { new: 'New', improved: 'Improved', fixed: 'Fixed' }

export interface ReleaseNote {
  /** a name What's New draws a glyph for */
  icon: string
  kind: ReleaseKind
  /** five words at most, naming the feature */
  title: string
  /** one short sentence; left out only by SMALL_FIXES */
  desc?: string
}

/** The one line for everything too small to name. Always last in a release. */
export const SMALL_FIXES: ReleaseNote = { icon: 'settings', kind: 'fixed', title: 'Bug fixes and small improvements' }

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    icon: 'gift',
    kind: 'new',
    title: 'Your year is ready',
    desc: 'Spendr Wrapped opens in January with your whole year, plus a plan for 2027.',
  },
  {
    icon: 'settings',
    kind: 'improved',
    title: 'Shorter Settings',
    desc: 'Settings on your phone now takes less scrolling.',
  },
  {
    icon: 'wallet',
    kind: 'improved',
    title: 'Lights out wallet',
    desc: 'In Lights out, the main card on Home keeps its stitching and texture.',
  },
  {
    icon: 'chart',
    kind: 'fixed',
    title: 'Net worth by month',
    desc: 'This month now matches today’s total, and installments count when you bought them.',
  },
  SMALL_FIXES,
]
