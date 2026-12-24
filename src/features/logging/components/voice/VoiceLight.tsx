import { useEffect, useRef } from 'react'

import { cx } from '@/shared/ui/cx'
import { prefersReducedMotion } from '@/shared/ui/motion'

/** Each patch of light: where its left edge is, how wide and tall it is, and its colours. */
const PATCHES = [
  { left: -20, wide: 76, tall: 0.92, colour: 'bg-[#5fb0ff] dark:bg-[#0f4fd0]' },
  { left: 44, wide: 76, tall: 0.92, colour: 'bg-[#7cc0ff] dark:bg-[#1261e6]' },
  { left: 10, wide: 80, tall: 0.82, colour: 'bg-primary' },
  { left: 24, wide: 52, tall: 0.34, colour: 'bg-[#d3ebff] dark:bg-[#a9d8ff]' },
]
/** As tall as it gets, at the top of a voice. */
const TALL = 320
const LOW = 130 / TALL

/**
 * Blue light rising from the bottom of the screen with a voice: that it is
 * listening, seen without reading anything.
 *
 * The one light in the app (DESIGN.md, Motion). It is there only while the
 * microphone is on. With less motion asked for it is still there, and still.
 *
 * It also says how loud it is, as --loud on what it is in, for the microphone
 * over it (VoiceDisc).
 */
export default function VoiceLight({ on, level }: { on: boolean; level: () => number }) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const patches = [...(box.current?.children ?? [])] as HTMLElement[]
    const draw = (t: number, loud: number) =>
      patches.forEach((p, i) => {
        const tall = (LOW + (1 - LOW) * loud) * (1 + 0.12 * Math.sin(t * 1.9 + i * 2.1))
        p.style.transform = `translateX(${(Math.sin(t * 0.7 + i * 2) * 3).toFixed(2)}%) scaleY(${tall.toFixed(3)})`
      })
    if (!on) return
    if (prefersReducedMotion()) {
      draw(0, 0.35)
      return
    }
    const around = box.current?.parentElement
    let frame = 0
    let loud = 0
    const step = (ms: number) => {
      // Up with a word at once, and down after it slowly: a light, not a meter.
      const to = level()
      loud += (to - loud) * (to > loud ? 0.35 : 0.08)
      draw(ms / 1000, loud)
      around?.style.setProperty('--loud', loud.toFixed(3))
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      around?.style.removeProperty('--loud')
    }
  }, [on, level])

  return (
    <div
      ref={box}
      aria-hidden="true"
      className={cx(
        'absolute inset-x-0 bottom-0 h-full overflow-hidden pointer-events-none transition-opacity duration-slow ease-out',
        on ? 'opacity-60 dark:opacity-85' : 'opacity-0',
      )}
    >
      {PATCHES.map(p => (
        <div
          key={p.left}
          className={cx(
            // Softer where it is wide, or a computer sees the edge of each patch.
            'absolute rounded-full blur-[38px] md:blur-[84px] will-change-transform',
            p.colour,
          )}
          style={{
            left: `${p.left}%`,
            width: `${p.wide}%`,
            height: TALL * p.tall,
            bottom: -TALL * p.tall * 0.42,
            // It grows from the edge of the screen, which is this far down it.
            transformOrigin: '50% 58%',
            transform: `scaleY(${LOW})`,
          }}
        />
      ))}
    </div>
  )
}
