import { cx } from './cx'

/**
 * The turning ring that says "working on it".
 *
 * ── What it settles ──
 *
 * 24 of these were written by hand, one `border-2 … rounded-full
 * animate-spin` span at a time, in six sizes and nine colourings. The sizes
 * and colourings are kept exactly, so moving a call site here changes no
 * pixel; what changes is that the next one is a prop, not a tenth recipe.
 *
 * New code reaches for `primary` (on a page or a card), `white` (on the
 * accent) or `current` (follows the text it sits in). The other tones keep
 * older screens as they were and should fold into those three when the
 * screen is next redesigned.
 *
 * ── Why it still uses animate-spin ──
 *
 * Reduce motion keeps spinners turning (index.css, `html.reduce-motion
 * .animate-spin`): a still ring reads as frozen, and the turn is the only
 * thing telling the person the app has not hung. So the class stays, and
 * this is the one place allowed to write it (the design check flags any
 * other).
 *
 * ── inline-block ──
 *
 * Width, height and transform do nothing on an inline box. Most call sites
 * sat in a flex parent, which hides that; the three in a settings row's
 * right-hand slot did not, and drew a thin unturning sliver.
 *
 * aria-hidden: the words beside it ("Saving…", "Preparing download…") are
 * what a screen reader should say.
 */

const TONE = {
  /** The accent on a page, card or sheet. */
  primary: 'border-primary/30 border-t-primary',
  /** On the accent: inside a primary button. */
  white: 'border-white/30 border-t-white',
  /** Follows the text colour it sits in: Button's own. */
  current: 'border-current/30 border-t-current',
  /** Older: a brighter track on the accent (sign in, import). */
  'white-40': 'border-white/40 border-t-white',
  /** Older: the onboarding's dark glass stage. */
  'white-25': 'border-white/25 border-t-white',
  /** Older: a full accent ring with a gap rather than a faint track. */
  'primary-gap': 'border-primary border-t-transparent',
  /** Older: a full ring in the text colour, with a gap. */
  'current-gap': 'border-current border-t-transparent',
  /** Older: a slate track, for a light surface whatever the theme. */
  slate: 'border-slate-300 border-t-primary',
  /** The computer's tokens: the strong border and the text colour. */
  desktop: 'border-[var(--d-border-strong)] border-t-[var(--d-text)]',
} as const

/** Pixel sizes; each maps to the Tailwind box it always was. */
const SIZE = {
  12: 'w-3 h-3',
  16: 'w-4 h-4',
  24: 'w-6 h-6',
  28: 'w-7 h-7',
  32: 'w-8 h-8',
  40: 'w-10 h-10',
} as const

export type SpinnerTone = keyof typeof TONE
export type SpinnerSize = keyof typeof SIZE

export interface SpinnerProps {
  size?: SpinnerSize
  tone?: SpinnerTone
  /** Layout only: where it sits (`shrink-0`, `ml-0.5`), never how it looks. */
  className?: string
  /**
   * For a colour that comes from data rather than a tone, such as a
   * swipe track's own ink. Not for layout.
   */
  style?: React.CSSProperties
}

export default function Spinner({ size = 16, tone = 'primary', className, style }: SpinnerProps) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-block rounded-full animate-spin',
        SIZE[size],
        // The 12px ring is drawn in a 1px line; 2px would fill half of it.
        size === 12 ? 'border' : 'border-2',
        TONE[tone],
        className,
      )}
      style={style}
    />
  )
}

/**
 * Turns whatever it holds, for an icon that is its own spinner (the sync
 * arrows). `on` stops it without remounting the icon, so the glyph does not
 * blink when syncing ends.
 */
export interface SpinProps {
  on?: boolean
  /** Layout only: the display the icon's box needs. */
  className?: string
  children: React.ReactNode
}

export function Spin({ on = true, className, children }: SpinProps) {
  return <span className={cx(on && 'animate-spin', className)}>{children}</span>
}
