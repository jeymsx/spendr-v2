import { IconChevronRight } from '@/shared/components/Icons'

import { cx } from './cx'

export interface RowChevronProps {
  /** Layout only: `-mr-1`, `self-start`. */
  className?: string
}

/**
 * "This row opens something": the last thing in it, and always this.
 *
 * It was drawn six ways: five sizes and weights bare, and in a grey disc in
 * Settings. The disc made every row there look as if it held a second
 * button, and one list could show two of them. Bare, one size, one colour.
 */
export default function RowChevron({ className }: RowChevronProps) {
  return (
    <span className={cx('shrink-0 text-slate-300 dark:text-slate-600', className)} aria-hidden="true">
      <IconChevronRight size={16} strokeWidth="2" />
    </span>
  )
}
