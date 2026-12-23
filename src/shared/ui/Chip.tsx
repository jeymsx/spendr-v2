import { chipLook } from './chipLook'
import { cx } from './cx'

import type { ChipSize } from './chipLook'

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Chosen. Leave it out for a chip that does something rather than being on or off. */
  on?: boolean
  size?: ChipSize
}

/**
 * One choice in a row of them that fit their own words: a filter, how often a
 * bill repeats, a folder.
 *
 * ── A chip, or a segmented control ──
 *
 * Two to four choices that share the width are <Segmented>. More than that,
 * or a row that scrolls, or several that can be on at once, are chips.
 *
 * ── One way to look chosen ──
 *
 * There were three: a pale tint with a blue edge, a filled square, and a
 * filled capsule. Chosen is the accent, filled, the same as a segment and a
 * primary button, so it never has to be read twice.
 */
export default function Chip({ on, size = 'md', className, children, type = 'button', ...rest }: ChipProps) {
  return (
    <button type={type} aria-pressed={on} className={cx(chipLook(!!on, size), className)} {...rest}>
      {children}
    </button>
  )
}
