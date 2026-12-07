import { useEffect, useState } from 'react'

import { useSlide } from '@/features/recap/components/Parts'
import { useReduceMotion } from '@/shared/hooks/useReduceMotion'

/**
 * The game plan's scene, a step at a time: 0 the year on its own, 1..n each
 * move on its own, then `end`, the whole plan as a list. The slide's time
 * waits for the steps; Reduce motion starts at the end.
 *
 * @param end  the last step: the number of moves, plus one
 */
export function usePlanSteps(end: number) {
  const { wait } = useSlide()
  const reduce = useReduceMotion()
  const [step, setStep] = useState(reduce ? end : 0)
  useEffect(() => {
    if (reduce || step >= end) {
      wait?.(false)
      return
    }
    wait?.(true)
    const t = setTimeout(() => setStep(s => s + 1), step === 0 ? 1800 : 2100)
    return () => clearTimeout(t)
    // wait is made afresh each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, end, reduce])
  useEffect(() => () => wait?.(false), []) // eslint-disable-line react-hooks/exhaustive-deps
  return step
}
