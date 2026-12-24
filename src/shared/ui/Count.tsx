import { cx } from './cx'

/**
 * How many are waiting, on the corner of a bell or a shortcut.
 *
 * 18px, a circle for one digit and a pill for more, and never more than "9+":
 * past nine the exact number stops being the point. Nothing at all for none.
 * It is a picture: the control it sits on says the number in its own label.
 *
 * The ring is the page's own colour, so it reads as cut out of what it is on.
 * Somewhere else, say which: `[--count-ring:var(--d-panel)]`.
 */
const TONE = {
  /** Something wants you. */
  alert: 'bg-red-600 text-white ring-2 ring-(--count-ring,var(--surface-page))',
  /** On a control that is filled with the accent. */
  onAccent: 'bg-on-primary text-primary',
}

export interface CountProps {
  n: number
  max?: number
  tone?: keyof typeof TONE
  /** Where it sits: `absolute -top-0.5 -right-0.5`. */
  className?: string
}

export default function Count({ n, max = 9, tone = 'alert', className = '' }: CountProps) {
  if (!(n > 0)) return null
  return (
    <span
      aria-hidden="true"
      className={cx(
        'pointer-events-none min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center',
        'text-10 leading-none font-bold tabular-nums',
        TONE[tone],
        className,
      )}
    >
      {n > max ? `${max}+` : n}
    </span>
  )
}
