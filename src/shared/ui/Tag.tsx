import { cx } from './cx'

/**
 * A word about the thing beside it: Overdue, Paused, Refund, Expense.
 *
 * It is not pressed; one that is, is a <Chip>. A number on a corner is a
 * <Count>.
 *
 * ── One height ──
 *
 * There were 22 by hand in nine paddings, 16 to 24px tall, so two on one line
 * could be seen not to match. It is 20px, which is the line of a row's name,
 * so a tag beside one never makes its row taller. `lg` stands on its own, under
 * a heading or in a card's corner.
 *
 * It never wraps, and a word too long for its place is cut with dots.
 */

const TONE = {
  /** A fact: Paused, a currency. */
  neutral: 'bg-slate-100 text-slate-600 dark:bg-white/[0.08] dark:text-slate-300',
  /** Something of yours, or new. */
  accent: 'bg-primary/10 dark:bg-primary/20 accent-ink',
  /** Paid, money in. */
  good: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  /** Due, needs a look. */
  warn: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  /** Overdue, money out. */
  bad: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  /** On a coloured face, whatever the theme; on the net worth card, in the card's own ink. */
  onColour: 'bg-wallet-fill text-wallet',
}

const SIZE = {
  md: 'h-5 px-2 text-11',
  lg: 'h-7 px-3 text-12',
}

export type TagTone = keyof typeof TONE
export type TagSize = keyof typeof SIZE

export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: TagTone
  size?: TagSize
  /** A mark before the word. */
  icon?: React.ReactNode
}

export default function Tag({ tone = 'neutral', size = 'md', icon, className = '', children, ...rest }: TagProps) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 max-w-full items-center gap-1 rounded-full font-semibold align-middle',
        SIZE[size],
        TONE[tone],
        className,
      )}
      {...rest}
    >
      {icon}
      <span className="min-w-0 truncate">{children}</span>
    </span>
  )
}
