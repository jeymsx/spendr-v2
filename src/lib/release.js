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
export const RELEASE_DATE = '2026-12-07'

/**
 * @typedef {object} ReleaseNote
 * @property {string} icon   a name What's New draws a glyph for
 * @property {string} title
 * @property {string} desc   one sentence, two at most
 */

/** @type {ReleaseNote[]} */
export const RELEASE_NOTES = [
  {
    icon: 'gift',
    title: 'A brighter yearly Wrapped',
    desc: 'Your year in review, out January 1, now moves through chapters on a living, grainy background, with numbers that count up.',
  },
  {
    icon: 'sparkle',
    title: 'Music for your year',
    desc: 'The yearly Wrapped plays a track for each part of your year. The speaker button turns it off.',
  },
  {
    icon: 'trophy',
    title: 'Every badge, all at once',
    desc: 'The yearly Wrapped shows every badge you earned on moving rows, and your game plan plays one move at a time.',
  },
  {
    icon: 'receipt',
    title: 'Cards to share',
    desc: 'It ends on three cards to share: your year, your money personality and your top categories. Hide amounts shows percentages instead.',
  },
]
