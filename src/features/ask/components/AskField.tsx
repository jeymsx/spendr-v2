import { forwardRef } from 'react'

import { cx } from '@/shared/ui/cx'

import AskGlyph from './Glyphs'

export interface AskFieldProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  /** An answer is on its way, or the ledger is still loading. */
  busy?: boolean
  onFocus?: () => void
  onBlur?: () => void
}

/** Where you ask: one line, with one round button at its end. */
const AskField = forwardRef<HTMLInputElement, AskFieldProps>(function AskField(
  { value, onChange, onSend, busy = false, onFocus, onBlur },
  ref,
) {
  const ready = !!value.trim() && !busy
  return (
    <form
      className="ask-field flex h-14 items-center gap-2 rounded-full border pl-5 pr-2"
      onSubmit={e => {
        e.preventDefault()
        if (ready) onSend()
      }}
    >
      {/* 16px, or iOS zooms the page in on it. */}
      <input
        ref={ref}
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        placeholder="Ask or say anything"
        aria-label="Ask Spendr"
        enterKeyHint="send"
        autoComplete="off"
        maxLength={300}
        className="min-w-0 flex-1 bg-transparent text-base outline-none text-slate-900 placeholder:text-slate-500 dark:text-white dark:placeholder:text-slate-300"
      />
      {/* design-ok: the field's own round button, one of its three faces (send, talk, stop). */}
      <button
        type="submit"
        aria-label="Send"
        disabled={!ready}
        className={cx(
          'press press-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-quick',
          ready ? 'bg-primary text-on-primary' : 'text-slate-400 dark:text-slate-500',
        )}
      >
        <AskGlyph name="send" size={18} />
      </button>
    </form>
  )
})

export default AskField
