import { animate } from 'motion/react'
import { useEffect, useRef } from 'react'

import { useSlide } from '@/features/recap/components/Parts'
import { COUNT_DELAY, COUNT_S, EASE_COUNT } from '@/features/recap/lib/year/yearSlideKit'
import { useReduceMotion } from '@/shared/hooks/useReduceMotion'

/**
 * A figure counting up from zero in whole steps, written straight into the
 * element the ref is on. The slide's time waits for it (StoryShell's wait).
 * Reduce motion shows the number as it ends.
 *
 * @param to  the figure it ends on
 * @param format  how a figure along the way is written
 */
export function useCountUp(to: number, format: (v: number) => string) {
  const { wait } = useSlide()
  const reduce = useReduceMotion()
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduce) {
      el.textContent = format(to)
      return
    }
    wait?.(true)
    const c = animate(0, to, {
      duration: COUNT_S,
      delay: COUNT_DELAY,
      ease: EASE_COUNT,
      onUpdate: v => {
        el.textContent = format(v)
      },
      onComplete: () => wait?.(false),
    })
    return () => {
      c.stop()
      wait?.(false)
    }
    // The count runs once per figure; format and wait are made afresh each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, reduce])
  return { ref, reduce }
}
