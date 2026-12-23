import { cx } from './cx'

/* The drawing, shared by the control below and SwitchTrack. Kept as the exact
   strings Switch always emitted, in the same order. */
const TRACK = 'inline-flex items-center shrink-0 w-11 h-6 rounded-full p-0.5'
const TRACK_MOTION = 'transition-colors duration-base'
const trackFill = (on: boolean) => (on ? 'bg-primary' : 'bg-slate-200 dark:bg-white/25')
const THUMB = 'w-5 h-5 rounded-full shadow-sm transition-[transform,background-color] duration-base'
// White, except on an accent that is itself nearly white (index.css --accent-knob).
const thumbAt = (on: boolean) => (on ? 'translate-x-5 bg-(--accent-knob)' : 'translate-x-0 bg-white')

/**
 * The switch's picture alone, for a row that is itself the button: the whole
 * row toggles, and a second button inside it would be a button in a button.
 * Hidden from screen readers - the row carries the role and the state.
 * Preferences and the confirm sheet each drew their own copy of this.
 */
export function SwitchTrack({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={cx(TRACK, TRACK_MOTION, trackFill(on))}>
      <span className={cx(THUMB, thumbAt(on))} />
    </span>
  )
}

/**
 * An on/off switch.
 *
 * The same 44x24 track and 20px thumb the Settings toggles and the bill form
 * already draw by hand, as a real control: a button with role="switch" and
 * aria-checked, so a screen reader says "on" or "off" rather than "button".
 * `label` is required for the same reason IconButton's is - a switch has no
 * words of its own.
 *
 * `busy` is for a switch whose change takes a moment - asking the phone for
 * permission, reaching a server. It stops a second tap and dims, but keeps
 * showing the state it is on its way FROM, so it never claims a change that
 * has not happened yet.
 */
export interface SwitchProps {
  on: boolean
  onChange?: (on: boolean) => void
  label: string
  disabled?: boolean
  busy?: boolean
  className?: string
}

export default function Switch({ on, onChange, label, disabled = false, busy = false, className = '' }: SwitchProps) {
  // design-ok: press-missing. The thumb sliding across is the answer, as on
  // the platform's own switch; a shrinking track would be a second one.
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      aria-label={label}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      onClick={() => onChange?.(!on)}
      className={cx(TRACK, TRACK_MOTION, trackFill(on), disabled && 'opacity-40', busy && 'opacity-60', className)}
    >
      <span aria-hidden="true" className={cx(THUMB, thumbAt(on))} />
    </button>
  )
}
