import { cx } from './cx'

/**
 * Words you press, with no box: See all, Clear, Back to one category.
 *
 * For the small thing beside a heading or under a list. What a screen is for
 * is a <Button>.
 *
 * There were 14 by hand: some dimmed under a thumb and some did nothing, some
 * were in the accent and some in a shade of it, and few could be hit easily.
 * It is drawn as words and touched at 44px (`hit-slop`), and it dims the
 * moment a finger lands.
 */

const TONE = {
  accent: 'accent-ink',
  quiet: 'text-slate-500 dark:text-slate-400',
  danger: 'text-red-600 dark:text-red-400',
  /** On a screen that is dark whatever the theme. */
  onDark: 'text-primary',
}

/* Inside a sentence it takes the sentence's own size. */
const SIZE = {
  sm: 'text-12 leading-5',
  md: 'text-13 leading-5',
  inherit: '',
}

export interface TextButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: keyof typeof TONE
  size?: keyof typeof SIZE
  /** Underlined under a mouse, for one in a line of small print. */
  link?: boolean
}

export default function TextButton({
  tone = 'accent',
  size = 'md',
  link = false,
  type = 'button',
  className = '',
  children,
  ...rest
}: TextButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'relative hit-slop [--hit-x:-8px] inline-flex items-center gap-1 font-semibold select-none',
        'press press-fade active:opacity-60 disabled:opacity-40',
        SIZE[size],
        TONE[tone],
        link && 'underline-offset-2 hover:underline active:underline',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
