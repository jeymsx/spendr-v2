import { useCallback, useEffect, useRef } from 'react'

import { MONEY_OUT } from '@/shared/lib/tones'
import { EASE_SHEET } from '@/shared/ui/motion'
import Spinner from '@/shared/ui/Spinner'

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
 * ── It is revealed, not grown ──
 *
 * The capsule is always the track's full length and a clip-path shows the
 * part of it the knob has reached; the arrow moves by transform. Growing a
 * width and moving a `left` laid the sheet out again on every pointermove,
 * through a React render each time. The drag writes both straight to the
 * elements' styles, so a move costs neither a render nor a layout, and the
 * release eases them with a transition that can be caught by the next touch.
 * The shadow is a drop-shadow on a wrapper, because a clip-path cuts off the
 * element's own box-shadow along with everything else outside it.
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

/** The knob's diameter, and the capsule's height. */
const KNOB = 44
/** The groove between the capsule and the track's edge. */
const PAD = 4
/** How long a released knob takes to reach the end or come home. */
const GLIDE_MS = 220

/* The capsule's clip for a knob x along: the knob's own circle plus the run
   behind it, with an explicit KNOB/2 corner so the cap is a true semicircle
   whatever the length. */
const reveal = (x: number) => `inset(0 calc(100% - ${KNOB + x}px) 0 0 round ${KNOB / 2}px)`

/* The arrow, centred on the knob's middle and moved along with it. */
const ride = (x: number) => `translate(calc(-50% + ${x}px), -50%)`

/* The track's colour, and the arrow's to match.
 *
 * A delete wants red for the same reason it wants a drag: the gesture says
 * "this costs something" and the colour says which kind of something. The
 * arrow is a CSS variable rather than a class because it is an SVG stroke,
 * and the spinner borrows the same value so a delete in flight does not
 * suddenly spin in the accent colour. */
const TONE = {
  primary: { track: 'bg-primary', ink: 'var(--color-primary)', words: 'text-on-primary', knob: 'bg-(--accent-knob)' },
  danger: { track: 'bg-red-500', ink: MONEY_OUT, words: 'text-white', knob: 'bg-white' },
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
  const capsuleRef = useRef<HTMLSpanElement>(null)
  const knobRef = useRef<HTMLSpanElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const done = useRef(false)
  /* Whether a gesture is in flight, as a ref.

     This gate has to be readable in the same task that set it. A pointermove
     arriving in the same task as the pointerdown - which is exactly what a
     fast flick delivers, and what a synthetic gesture always delivers - has
     to see it already set, or the knob never moves and a full swipe does
     nothing. React state is committed on a later tick, which is how that
     happened once. */
  const active = useRef(false)

  const maxX = () => Math.max(0, (trackRef.current?.clientWidth ?? 0) - KNOB - PAD * 2)

  /* Where the knob is, written to the elements rather than kept in state so a
     drag never re-renders the sheet. `glide` eases there (a release), without
     it the knob is wherever the finger is. The label fades as the capsule
     comes to cover it, against the travel there is now. */
  const place = useCallback((x: number, glide: boolean) => {
    const capsule = capsuleRef.current
    const knob = knobRef.current
    const text = labelRef.current
    const travel = Math.max(0, (trackRef.current?.clientWidth ?? 0) - KNOB - PAD * 2)
    if (capsule) {
      capsule.style.transition = glide ? `clip-path ${GLIDE_MS}ms ${EASE_SHEET}` : 'none'
      capsule.style.clipPath = reveal(x)
    }
    if (knob) {
      knob.style.transition = glide ? `transform ${GLIDE_MS}ms ${EASE_SHEET}` : 'none'
      knob.style.transform = ride(x)
    }
    if (text) text.style.opacity = String(1 - (travel > 0 ? Math.min(1, x / travel) : 0) * 0.8)
  }, [])

  const reset = useCallback(() => {
    active.current = false
    place(0, true)
  }, [place])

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
    // Measured on every move, so a gesture is never clamped against the
    // travel of a track that has since changed size.
    knobAt.current = Math.max(0, Math.min(maxX(), next))
    place(knobAt.current, false)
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
      place(span, true) // stay at the end while the work happens
      onConfirm?.()
      return
    }
    reset()
  }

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
        ref={labelRef}
        className={`absolute inset-0 flex items-center justify-center
          text-14 font-semibold pointer-events-none ${skin.words}`}
      >
        {showLabel}
      </span>

      {/* The one white shape, full length and clipped back to the knob. The
          wrapper carries the shadow, which the clip would otherwise cut away.

          Centred by construction rather than by two paddings that have to
          agree with the track's height. top/bottom: PAD only lands in the
          middle while the track is exactly KNOB + 2*PAD tall, and the track
          takes a className - so one caller passing a height was all it took
          for the capsule to sit low in its own groove. An explicit height
          with a 50% offset cannot drift. */}
      <span
        className="absolute pointer-events-none"
        style={{
          top: '50%',
          left: PAD,
          right: PAD,
          height: KNOB,
          transform: 'translateY(-50%)',
          filter: 'drop-shadow(0 1px 4px rgba(0,0,0,0.2))',
        }}
      >
        <span ref={capsuleRef} className={`absolute inset-0 ${skin.knob}`} style={{ clipPath: reveal(0) }} />
      </span>

      {/* Rides the capsule's leading cap, which is why it is moved by the
          same x rather than parented to the shape - a child centred in a
          growing box would drift left as the box grew. */}
      <span
        ref={knobRef}
        className="absolute top-1/2 flex items-center justify-center pointer-events-none"
        style={{ left: PAD + KNOB / 2, transform: ride(0) }}
      >
        {busy ? (
          <Spinner style={{ borderColor: `${skin.ink}4d`, borderTopColor: skin.ink }} />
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
