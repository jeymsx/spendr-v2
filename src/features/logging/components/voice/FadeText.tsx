import { useState } from 'react'

import { cx } from '@/shared/ui/cx'

/** Words that change in place: the old ones fade out where the new ones fade in. */
export default function FadeText({ text, className }: { text: string; className?: string }) {
  const [last, setLast] = useState(text)
  const [was, setWas] = useState<string | null>(null)
  if (text !== last) {
    setWas(last)
    setLast(text)
  }
  return (
    <span className="grid">
      {was && (
        <span
          key={`was ${was}`}
          aria-hidden="true"
          className={cx('[grid-area:1/1] animate-[fadeOut_var(--dur-base)_var(--ease-out)_both]', className)}
        >
          {was}
        </span>
      )}
      <span
        key={text}
        className={cx(
          '[grid-area:1/1]',
          was !== null && 'animate-[fadeIn_var(--dur-base)_var(--ease-out)_both]',
          className,
        )}
      >
        {text}
      </span>
    </span>
  )
}
