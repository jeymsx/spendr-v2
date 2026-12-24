import { cx } from '@/shared/ui/cx'

/** The round tick itself: on, off, or a dash when only some of what it stands for are. */
export function TickMark({ on }: { on: boolean | 'some' }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-colors duration-quick',
        on ? 'bg-primary border-primary text-on-primary' : 'border-slate-300 dark:border-white/20',
      )}
    >
      <svg
        className={cx('transition-opacity duration-quick', !on && 'opacity-0')}
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={on === 'some' ? 'M6 12h12' : 'M5 12.5l4.5 4.5L19 7.5'} />
      </svg>
    </span>
  )
}

/**
 * Whether a row is among those being picked, in the place of its tile and as
 * wide, so the words beside it stay where they were when picking begins.
 */
export default function PickTick({ on }: { on: boolean }) {
  return (
    <span className="w-10 h-10 flex items-center justify-center" aria-hidden="true">
      <TickMark on={on} />
    </span>
  )
}
