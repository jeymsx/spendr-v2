import { useId } from 'react'

import { cx } from './cx'
import SectionLabel from './SectionLabel'

/**
 * One text field, one look, everywhere.
 *
 * ── What it settles ──
 *
 * The app had three field idioms. The add-forms: a 12px sentence-case label
 * above a 52px filled row at radius 16. Settings: an 11px UPPERCASE
 * letter-spaced caption above a 48px row at radius 16, with a focus ring. And
 * several pages had a one-off of their own. Same control, two sizes, two label
 * styles, two shadows.
 *
 * This is the add-forms' version, because that is the one that already read as
 * designed rather than generated - with the radius taken to a capsule to match
 * the buttons. 48px tall, label above in sentence case, filled, a hairline
 * border, and the same inset highlight in dark that the app's other surfaces
 * use.
 *
 * (An earlier attempt cut the label into a notch in the border - the outlined
 * Material look. It worked, and it was still wrong for this app: every other
 * surface here is filled, so an outlined field was the odd one out. What the
 * notch taught about legend geometry is in the git history rather than here.)
 *
 * ── It is a real <input>, and that is the point ──
 *
 * Nothing here fakes a control. A contenteditable or a div-with-a-caret loses
 * the keyboard type - `inputMode="decimal"` is why a money field opens a
 * number pad - and loses autofill, the Done bar, select-all, dictation and
 * VoiceOver with it. Only the styling moved.
 */

/* The label that used to live here is SectionLabel now - it turned out to be
   the same component the pages were spelling out 65 times to caption a list,
   a chart or a group of cards. Field renders it below. */

/**
 * The frame every field wears: capsule, filled, hairline, 48px.
 *
 * 48 and not the 52 it was: a switcher, a row of a sheet and a form's button
 * are 48, and they all stand in the same column as fields. Four pixels
 * between neighbours the same width reads as a mistake.
 *
 * Exported because plenty of "fields" in this app are not inputs - the
 * account row opens a picker, the date row holds a native date control, the
 * category row is a button. They take the frame and skip the rest.
 */
export function fieldFrame(invalid = false) {
  return cx('flex items-center gap-3 px-5 h-12 rounded-full', fieldSurface(invalid))
}

/**
 * The fill and the hairline, without the size.
 *
 * Split out of fieldFrame for the one control that is a field but not 48px
 * tall: a search bar is a 38px capsule, and `cx` deliberately does not
 * resolve conflicts, so a caller cannot shrink a frame that names its own
 * height. Rather than let SearchField copy three colour strings and drift,
 * both take the surface from here and name their own box.
 *
 * The order of what this emits is load-bearing only in that fieldFrame's
 * output has to stay exactly what it always was - the visual snapshot
 * records class strings verbatim.
 */
export function fieldSurface(invalid = false) {
  return cx(
    'bg-white dark:bg-primary/[0.07]',
    'dark:shadow-[inset_0_1px_0_rgba(var(--color-primary-rgb),0.08)]',
    'border transition-colors duration-quick',
    invalid ? 'border-red-300 dark:border-red-500/45' : 'border-edge dark:border-primary/[0.14]',
    /* Where the caret is. The hairline turns primary while the field - or
       the input inside a frame - has focus, so a form says which line is
       being typed into. :focus-visible, not :focus, so a frame that is a
       button (a picker row) does not light up on a tap. An invalid field
       keeps its red. */
    !invalid &&
      'focus-visible:border-primary/60 has-[:focus-visible]:border-primary/60 dark:focus-visible:border-primary/50 dark:has-[:focus-visible]:border-primary/50',
  )
}

/**
 * The same frame, for a bare `<input>` that brings its own layout.
 *
 * `block w-full` replaces the frame's flex row: there is no glyph beside the
 * text, so there is nothing to lay out. Was `inputClass` in
 * features/accounts/components/Shared.tsx, private to the account form, until the create
 * flow needed the same thing - which is the whole reason the two screens
 * looked different.
 */
export function fieldInputClass(invalid = false) {
  return cx(
    fieldFrame(invalid).replace('flex items-center gap-3', 'block w-full'),
    'text-sm font-medium text-slate-800 dark:text-white',
    'placeholder-slate-400 dark:placeholder-slate-500 placeholder:font-normal',
    'outline-none',
  )
}

export interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label?: React.ReactNode
  hint?: React.ReactNode
  error?: React.ReactNode
  left?: React.ReactNode
  right?: React.ReactNode
  children?: React.ReactNode
  className?: string
  inputClassName?: string
  id?: string | null
  disabled?: boolean
}

export default function Field({
  /** The words above the field. */
  label,
  /** Shown under it, muted. */
  hint = null,
  /** A string turns the frame red. It is said in the hint's place, or beside
   *  the label when there is no hint: never on a line of its own, which would
   *  push the rest of the form down as it appeared. */
  error = null,
  /** Leading content inside the frame - an icon, a currency mark. */
  left = null,
  /** Trailing content inside the frame - a unit, a tick, a chevron. */
  right = null,
  /**
   * Anything other than a plain input: a <select>, or a button that opens a
   * picker. It gets the same frame, so a field that is not a text box still
   * looks like one.
   */
  children = null,
  className = '',
  inputClassName = '',
  id: idProp = null,
  disabled = false,
  ...rest
}: FieldProps) {
  const autoId = useId()
  const id = idProp ?? autoId
  const msgId = `${id}-msg`
  const invalid = !!error
  const below = hint ? error || hint : null

  return (
    <div className={cx('w-full', className)}>
      {/* htmlFor only when this wraps a real input: pointing a label at a
          <button> or a native date picker that a caller passed as children
          would name something it does not own. */}
      {label && (
        <SectionLabel htmlFor={children ? null : id} error={hint ? null : error && <span id={msgId}>{error}</span>}>
          {label}
        </SectionLabel>
      )}

      <div className={cx(fieldFrame(invalid), disabled && 'opacity-40')}>
        {left && <span className="shrink-0 flex items-center text-slate-400 dark:text-slate-500">{left}</span>}

        {children ?? (
          <input
            id={id}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            aria-describedby={hint || error ? msgId : undefined}
            className={cx(
              'flex-1 min-w-0 bg-transparent outline-none',
              'text-sm font-medium text-slate-800 dark:text-white',
              'placeholder-slate-400 dark:placeholder-slate-500 placeholder:font-normal',
              inputClassName,
            )}
            {...rest}
          />
        )}

        {right && <span className="shrink-0 flex items-center text-slate-400 dark:text-slate-500">{right}</span>}
      </div>

      {below && (
        <p
          id={msgId}
          className={cx(
            'mt-1.5 px-1 text-11 leading-snug',
            invalid ? 'text-red-500 dark:text-red-400' : 'text-slate-400 dark:text-slate-500',
          )}
        >
          {below}
        </p>
      )}
    </div>
  )
}
