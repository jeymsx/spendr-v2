import { middleSplit } from './middleSplit'

export interface MiddleTruncateProps {
  text: string
  className?: string
}

/**
 * A name on one line that is cut in the middle when it does not fit:
 * "Meralco electric… 2nd floor". Two bills from one company often differ
 * only at the end, which an ellipsis at the end hides. When it fits, it reads
 * as plain text. The whole name is in the tooltip, and is what a screen
 * reader hears rather than the two halves.
 */
export default function MiddleTruncate({ text, className = '' }: MiddleTruncateProps) {
  const { head, tail } = middleSplit(text)
  if (!tail) {
    return (
      <span className={`block truncate ${className}`} title={text}>
        {text}
      </span>
    )
  }
  return (
    <span className={`flex min-w-0 ${className}`} title={text}>
      <span className="sr-only">{text}</span>
      {/* Never narrower than a letter and the dots: with less, the cut showed no dots at all. */}
      <span aria-hidden="true" className="min-w-[2em] truncate whitespace-pre">
        {head}
      </span>
      <span aria-hidden="true" className="shrink-0 whitespace-pre">
        {tail}
      </span>
    </span>
  )
}
