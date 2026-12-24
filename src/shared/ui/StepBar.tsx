import { cx } from './cx'

/**
 * How far through a few steps you are: a bar for each, filled up to this one.
 *
 * There were four, in dots of three sizes and one row of bars, and three of
 * them stretched a dot into a pill as you went, which is a width being
 * animated. Bars only change colour, and say how many are left at a glance.
 *
 * The bars share the width they are given, so the caller says how wide.
 */
export interface StepBarProps {
  /** Which one, counting from 0. */
  at: number
  count: number
  /** What the steps are of, for a screen reader: "Setup". */
  label: string
  /** On a screen that is dark whatever the theme. */
  onDark?: boolean
  /** Layout only: `w-28`, `px-5`. */
  className?: string
}

export default function StepBar({ at, count, label, onDark = false, className = '' }: StepBarProps) {
  const now = Math.min(Math.max(at, 0), count - 1)
  return (
    <div
      className={cx('flex items-center gap-1.5', className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={now + 1}
      aria-valuetext={`Step ${now + 1} of ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={cx(
            'h-1 flex-1 rounded-full transition-colors duration-slow',
            i <= now ? 'bg-primary' : onDark ? 'bg-white/20' : 'bg-slate-200 dark:bg-white/[0.14]',
          )}
        />
      ))}
    </div>
  )
}
