import { useRef } from 'react'

/** Longest a finger rests before it counts as holding, in ms, and how far it may drift while it does, in px. */
const HOLD_MS = 480
const HOLD_SLOP = 10

/**
 * Holding a finger on something: what a phone has instead of a right click.
 *
 * `bind(item)` goes on the element. Moving past a few pixels is a scroll or a
 * swipe and not a hold, and the click that may follow the release is
 * swallowed, since it is not a tap on what was held.
 *
 * Only ever a shortcut: nothing on the screen says a thing can be held, so
 * whatever it does has to be reachable with a tap as well.
 */
export function useHold<T>(onHold: (item: T, el: HTMLElement) => void) {
  const hold = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  const held = useRef(false)

  const stop = () => {
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
  }

  const bind = (item: T) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'touch') return
      stop()
      const el = e.currentTarget
      hold.current = {
        x: e.clientX,
        y: e.clientY,
        timer: setTimeout(() => {
          hold.current = null
          held.current = true
          navigator.vibrate?.(8)
          onHold(item, el)
        }, HOLD_MS),
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const h = hold.current
      if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > HOLD_SLOP) stop()
    },
    onPointerUp: () => {
      stop()
      if (held.current)
        setTimeout(() => {
          held.current = false
        }, 450)
    },
    onPointerCancel: stop,
    onPointerLeave: stop,
    onClickCapture: (e: React.MouseEvent) => {
      if (!held.current) return
      held.current = false
      e.preventDefault()
      e.stopPropagation()
    },
    className: 'select-none [-webkit-touch-callout:none]',
  })

  return { bind, stop }
}
