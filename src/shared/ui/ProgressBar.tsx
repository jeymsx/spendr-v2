import { cx } from './cx'

/**
 * One bar, for every proportion this app draws.
 *
 * ── What it settles ──
 *
 * There were eight recipes: three track greys - white/[0.07] on insights,
 * white/[0.08] on debts, white/[0.10] on budget and goals - and four heights,
 * h-1 through h-2.5, for the same object, two of them on one screen.
 *
 * slate-200 / white-10% wins because it is the most common and the most
 * legible of the three; anything fainter disappears under a coloured fill.
 */
/**
 * The fill is full width and clipped back to its share, rather than grown by
 * its width: a clip animates on the compositor, a width lays out the page
 * every frame, and the bars on Home all moved at once over 700ms. The
 * `round` keeps the clipped end as rounded as the track's.
 */
function reveal(pct: number) {
  return {
    clipPath: `inset(0 ${100 - pct}% 0 0 round 9999px)`,
    transition: 'clip-path var(--dur-slow) var(--ease-out), background-color var(--dur-slow) var(--ease-out)',
  }
}

export interface ProgressBarProps {
  value?: number
  color?: string
  fillClass?: string
  className?: string
}

export default function ProgressBar({
  /** 0-100. Values over 100 fill the bar. */
  value = 0,
  /** The fill's colour, as a value. A category's own colour, usually. */
  color,
  /**
   * The fill's colour as a class, for the fills that are the accent or a
   * semantic tone rather than data - `bg-primary`, `bg-emerald-500`. Two
   * callers resolved this by hand because the first version only took a
   * value, and `bg-primary` cannot be one: it is a CSS variable the theme
   * rewrites.
   */
  fillClass = '',
  className = '',
}: ProgressBarProps) {
  /* One thickness, and no prop to choose another.
     
     The first version offered `sm` and `md`, which sounds harmless and is not:
     the budget page immediately ended up with two sizes, and goals with an 8px card bar above 6px row bars. Two
     bars of different weights on one screen read as a mistake whatever the
     reason, and the reason here was only that a prop existed to make them
     differ. 6px is what four of the six call sites already were. */
  const h = 'h-1.5'

  /* A sliver rather than nothing, once there is anything at all to show.
     Goals and Debts both did this by hand - `Math.max(pct > 0 ? 2 : 0, pct)`
     - because a goal with 40 pesos in it against a 100,000 target rounds to a
     bar you cannot see, which reads as "nothing saved" rather than "barely
     started". */
  const raw = Math.max(0, Math.min(value, 100))
  const pct = raw > 0 ? Math.max(raw, 2) : 0

  return (
    <div className={cx(h, 'rounded-full overflow-hidden bg-slate-200 dark:bg-white/[0.10]', className)}>
      <div className={cx('h-full rounded-full', fillClass)} style={{ ...reveal(pct), backgroundColor: color }} />
    </div>
  )
}
