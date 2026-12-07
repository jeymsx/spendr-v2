import { useCallback, useEffect, useRef, useState } from 'react'

import { EASE_SHEET } from '@/shared/ui/motion'

/**
 * A pill you drag to commit, for actions that should cost more than a tap.
 *
 * Posting a bill writes a transaction, moves a balance and advances a due
 * date. A tap is the same gesture as scrolling past it, which is why the
 * confirmation sheet gained one in the first place - but a tap on the
 * confirmation is still a tap, and a deliberate drag is the cheapest way to
 * make the last step need intent.
 *
 * ── The white shape and the circle are one thing ──
 *
 * The track is the accent colour end to end. Over it sits a single white
 * capsule, pinned to the left, whose RIGHT CAP is the circle - so as it
 * grows there is no second shape behind anything, just one form getting
 * longer with the arrow riding its leading end. At rest its width equals its
 * height and it is exactly a circle.
 *
 * This took three tries. A fill that stopped flush past a separate knob left
 * a hard vertical cut beside the circle. Rounding that fill with
 * border-radius 9999 produced a lopsided blob, because a radius larger than
 * half the box is scaled proportionally - a 26x52 element does not round to
 * a circle, it rounds to a 13x26 ellipse. Hence the explicit KNOB/2 here:
 * 22px is never more than half of either dimension, so the cap is always a
 * true semicircle.
 *
 * ── Why a pointerdown anywhere on the track, not only the knob ──
 *
 * A 44px knob on a 320px track is a small target for a thumb arriving at the
 * middle of a pill that plainly says "drag me". The knob jumps to the finger
 * on contact and follows from there, so the gesture starts wherever you
 * touched.
 *
 * ── Touch pointers capture themselves ──
 *
 * A touch pointer is implicitly captured to the element that received
 * pointerdown, so pointermove keeps firing on this element even once the
 * finger leaves it. A mouse does NOT, hence the explicit setPointerCapture -
 * without it, dragging off the pill loses the pointer and the knob sticks.
 *
 * ── Keyboards cannot drag ──
 *
 * So Enter and Space confirm outright. That is not a loophole in the intent:
 * the drag exists to stop a thumb committing by accident on a surface where
 * everything else is a tap, and a keyboard user pressing Enter on a focused
 * control labelled "Swipe to post" has been every bit as deliberate. A
 * pointer tap does nothing, which is the part that matters.
 */

/** How far along the travel counts as committed. */
const THRESHOLD = 0.82

/* The track's colour, and the arrow's to match.
 *
 * A delete wants red for the same reason it wants a drag: the gesture says
 * "this costs something" and the colour says which kind of something. The
 * arrow is a CSS variable rather than a class because it is an SVG stroke,
 * and the spinner borrows the same value so a delete in flight does not
 * suddenly spin in the accent colour. */
const TONE = {
  primary: { track: 'bg-primary', ink: 'var(--color-primary)' },
  danger: { track: 'bg-red-500', ink: '#ef4444' },
}

export interface SwipeConfirmProps {
  onConfirm?: () => void
  label?: string
  confirmingLabel?: string
  busy?: boolean
  disabled?: boolean
  /** 'primary' to commit something, 'danger' to destroy it. */
  tone?: keyof typeof TONE
  className?: string
}

export default function SwipeConfirm({
  onConfirm,
  label = 'Swipe to confirm',
  confirmingLabel = 'Working…',
  busy = false,
  disabled = false,
  /** 'primary' to commit something, 'danger' to destroy it. */
  tone = 'primary',
  className = '',
}: SwipeConfirmProps) {
  const skin = TONE[tone] ?? TONE.primary
  const trackRef = useRef<HTMLDivElement>(null)
  const [x, setX] = useState(0) // knob offset in px
  const [dragging, setDragging] = useState(false)
  /* State, not a ref. The fill width and the label's fade are computed from
     x/travel during render, and a ref read there does not make the component
     re-render when it changes - which the hooks rule is right to flag even
     though this one happens to be set before x ever moves. */
  const [travel, setTravel] = useState(0)
  const done = useRef(false)
  /* Whether a gesture is in flight, as a ref.
  
     This gate has to be readable in the same task that set it. `dragging`
     state is not: React commits it on a later tick, so a pointermove
     arriving in the same task as the pointerdown - which is exactly what a
     fast flick delivers, and what a synthetic gesture always delivers - was
     tested against `false` and dropped. The knob never moved and a full
     swipe did nothing.
  
     The state stays, because the transitions need to know; it just is not
     what decides whether a move counts. */
  const active = useRef(false)

  const KNOB = 44
  const PAD = 4

  const maxX = () => Math.max(0, (trackRef.current?.clientWidth ?? 0) - KNOB - PAD * 2)

  const reset = useCallback(() => {
    active.current = false
    setX(0)
    setDragging(false)
  }, [])

  useEffect(() => {
    if (!busy) done.current = false
  }, [busy])

  /* Where the finger landed and where the knob is now, as refs, so `end` reads
     this gesture's values rather than the ones its render closed over. */
  const landed = useRef(0)
  const knobAt = useRef(0)

  const begin = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || busy || done.current) return
    active.current = true
    landed.current = e.clientX
    knobAt.current = 0
    setTravel(maxX())
    setDragging(true)
    // Mice need this; touch pointers already have it implicitly.
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* not captureable */
    }
    move(e)
  }

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect) return
    // The knob centres on the finger, so the gesture starts where you touched.
    const next = e.clientX - rect.left - PAD - KNOB / 2
    // maxX() rather than the state, so the first move of a gesture is not
    // clamped against the previous gesture's travel.
    knobAt.current = Math.max(0, Math.min(maxX(), next))
    setX(knobAt.current)
  }

  const end = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active.current) return
    active.current = false
    const span = maxX()
    const t = span > 0 ? knobAt.current / span : 0
    /* The knob jumps to the finger on contact, so a tap near the right end
       already sits past the threshold. Only a real drag commits: the finger
       has to have travelled a good part of the track from where it landed. */
    const dragged = span > 0 && e.clientX - landed.current >= span * 0.4
    if (t >= THRESHOLD && dragged && !done.current) {
      done.current = true
      setX(span) // stay at the end while the work happens
      setDragging(false)
      onConfirm?.()
      return
    }
    reset()
  }

  const progress = travel > 0 ? Math.min(1, x / travel) : 0
  const showLabel = busy ? confirmingLabel : label

  return (
    <div
      ref={trackRef}
      onPointerDown={begin}
      onPointerMove={e => {
        if (active.current) move(e)
      }}
      onPointerUp={end}
      onPointerCancel={reset}
      role="button"
      tabIndex={disabled || busy ? -1 : 0}
      aria-label={showLabel}
      aria-disabled={disabled || busy}
      onKeyDown={e => {
        if (disabled || busy || done.current) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          done.current = true
          onConfirm?.()
        }
      }}
      className={`relative h-[52px] rounded-full overflow-hidden select-none
        ${skin.track} ${disabled ? 'opacity-40' : ''} ${className}`}
      style={{
        // The gesture owns the axis, or the sheet scrolls under the finger.
        touchAction: 'none',
        cursor: disabled || busy ? 'default' : 'grab',
      }}
    >
      {/* White on the accent, fading as the capsule comes to cover it. */}
      <span
        className="absolute inset-0 flex items-center justify-center
          text-14 font-semibold text-white pointer-events-none"
        style={{ opacity: 1 - progress * 0.8 }}
      >
        {showLabel}
      </span>

      {/* The one white shape. Explicit 22px radius, never 9999 - see above. */}
      <span
        className="absolute bg-white shadow-[0_1px_4px_rgba(0,0,0,0.2)] pointer-events-none"
        /* Centred by construction rather than by two paddings that have to
           agree with the track's height. top/bottom: PAD only lands in the
           middle while the track is exactly KNOB + 2*PAD tall, and the track
           takes a className - so one caller passing a height was all it took
           for the capsule to sit low in its own groove. An explicit height
           with a 50% offset cannot drift. */
        style={{
          top: '50%',
          transform: 'translateY(-50%)',
          height: KNOB,
          left: PAD,
          width: KNOB + x,
          borderRadius: KNOB / 2,
          transition: dragging ? 'none' : `width 220ms ${EASE_SHEET}`,
        }}
      />

      {/* Rides the capsule's leading cap, which is why it is positioned
          against the same x rather than parented to the shape - a child
          centred in a growing box would drift left as the box grew. */}
      <span
        className="absolute top-1/2 flex items-center justify-center pointer-events-none"
        style={{
          left: PAD + x + KNOB / 2,
          transform: 'translate(-50%, -50%)',
          transition: dragging ? 'none' : `left 220ms ${EASE_SHEET}`,
        }}
      >
        {busy ? (
          <span
            className="w-4 h-4 rounded-full border-2 animate-spin"
            style={{ borderColor: `${skin.ink}4d`, borderTopColor: skin.ink }}
          />
        ) : (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke={skin.ink}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h13M13 6l6 6-6 6" />
          </svg>
        )}
      </span>
    </div>
  )
}
