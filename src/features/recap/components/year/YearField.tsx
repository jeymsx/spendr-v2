import { useEffect, useRef, useState } from 'react'

import { FIELD_KINDS, createFieldRenderer, grainTile, rampData } from '@/features/recap/lib/year/fieldGl'
import { YEAR_GROUND } from '@/features/recap/lib/year/yearTheme'
import { useReduceMotion } from '@/shared/hooks/useReduceMotion'

import YearGlow from './YearGlow'

import type { YearTone } from '@/features/recap/lib/year/yearTheme'

/**
 * The year story's moving background: one canvas under every slide, drawing
 * the slide's field of heat (fieldGl.ts), with film grain over it.
 *
 * Between slides both fields are drawn and blended for a little under a
 * second, so the background never cuts. The field is drawn about 120 pixels
 * wide, at 30 frames a second, then stretched and blurred by the browser:
 * soft heat, at a phone's cost. The grain is a tile, nudged to a new place
 * twelve times a second.
 *
 * Without WebGL, or if the shader will not build, YearGlow draws the still
 * CSS glow. Reduce motion holds the field and the grain still; a slide's
 * colours still blend into the next, as a fade would.
 */

const BLEND_MS = 900
const DRAW_W = 120
const FRAME_MS = 1000 / 30
const GRAIN_MS = 83
// Where the field stands still under Reduce motion.
const STILL_AT = 3.2

const lookOf = (tone: YearTone) => ({ kind: FIELD_KINDS[tone.field], ramp: rampData(tone.ramp) })

export interface YearFieldProps {
  tone: YearTone
}

export default function YearField({ tone }: YearFieldProps) {
  const reduce = useReduceMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const grainRef = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  // What the frame loop reads: the field it is leaving, the one it is going to.
  const looks = useRef({ from: lookOf(tone), to: lookOf(tone), t0: -Infinity })
  const wake = useRef(() => {})
  const stillRef = useRef(reduce)
  stillRef.current = reduce

  useEffect(() => {
    const l = looks.current
    const now = performance.now()
    // A quick tap mid-blend starts from the field now showing, not the old one.
    if (now - l.t0 >= BLEND_MS / 2) l.from = l.to
    l.to = lookOf(tone)
    l.t0 = now
    wake.current()
    // By what is drawn, not the object: a tone is made afresh on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tone.field, tone.ramp])

  useEffect(() => wake.current(), [reduce])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const r = createFieldRenderer(canvas, YEAR_GROUND)
    if (!r) {
      setFailed(true)
      return
    }

    const size = () => {
      const box = canvas.getBoundingClientRect()
      r.size(DRAW_W, DRAW_W * (box.height / Math.max(1, box.width)))
    }
    size()
    const resize = new ResizeObserver(() => {
      size()
      wake.current()
    })
    resize.observe(canvas)

    let frame = 0
    let last = 0
    const draw = (now: number) => {
      frame = 0
      const l = looks.current
      const k = Math.min(1, (now - l.t0) / BLEND_MS)
      const still = stillRef.current
      if (still || now - last >= FRAME_MS - 2) {
        last = now
        r.draw(still ? STILL_AT : now / 1000, l.from, l.to, k * k * (3 - 2 * k))
      }
      // Still and settled: nothing changes, so stop drawing until woken.
      if (!(still && k >= 1)) frame = requestAnimationFrame(draw)
    }
    wake.current = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    wake.current()

    const lost = (e: Event) => {
      e.preventDefault()
      setFailed(true)
    }
    canvas.addEventListener('webglcontextlost', lost)
    return () => {
      cancelAnimationFrame(frame)
      frame = 0
      wake.current = () => {}
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      // StrictMode mounts twice on the same canvas, so the context is kept;
      // only what this run made is let go.
      r.dispose()
    }
  }, [])

  // The grain moves to a new place twelve times a second, unless held still.
  useEffect(() => {
    const el = grainRef.current
    if (!el || reduce) return
    const id = setInterval(() => {
      el.style.backgroundPosition = `${Math.round(Math.random() * 90)}px ${Math.round(Math.random() * 90)}px`
    }, GRAIN_MS)
    return () => clearInterval(id)
  }, [reduce])

  if (failed) return <YearGlow tone={tone} />
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: tone.base }} aria-hidden="true">
      {/* Larger than the frame, so the blur's soft edge falls outside it. */}
      <canvas
        ref={canvasRef}
        className="absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)]"
        style={{ filter: 'blur(6px)' }}
      />
      <div
        ref={grainRef}
        className="absolute inset-0 mix-blend-overlay"
        style={{ backgroundImage: `url(${grainTile()})`, backgroundSize: '128px 128px' }}
      />
    </div>
  )
}
