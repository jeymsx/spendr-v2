import { version } from '../../package.json'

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
 * The full history is lib/changelog.js, which only the changelog page loads.
 */
export const APP_VERSION = version

/** When this release went out, 'YYYY-MM-DD'. */
export const RELEASE_DATE = '2026-12-01'

/**
 * @typedef {object} ReleaseNote
 * @property {string} icon   a name What's New draws a glyph for
 * @property {string} title
 * @property {string} desc   one sentence, two at most
 */

/** @type {ReleaseNote[]} */
export const RELEASE_NOTES = [
  {
    icon: 'motion',
    title: 'Smoother sheets and swipes',
    desc: 'Sheets open and close smoothly and can be caught halfway. A quick tap no longer confirms a swipe by mistake.',
  },
  {
    icon: 'wallet',
    title: 'Amounts that always fit',
    desc: 'Amounts are never cut off any more, and big figures on Home shrink to fit.',
  },
  {
    icon: 'card',
    title: 'Clearer credit cards',
    desc: 'A card over its limit now says so plainly.',
  },
  {
    icon: 'target',
    title: 'Goals past the finish line',
    desc: 'A goal’s ring keeps going round once you pass 100%.',
  },
  {
    icon: 'contrast',
    title: 'Instant theme switch',
    desc: 'Light, dark and your accent colour change all at once, with no half-switched screen.',
  },
  {
    icon: 'desktop',
    title: 'A tidier computer view',
    desc: 'Menus open from the button you pressed, the keyboard stays inside dialogs and side panels, and side panels close smoothly.',
  },
]
