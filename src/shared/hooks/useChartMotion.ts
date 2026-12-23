import { useState } from 'react'

import { DUR_MORPH, EASE_MOVE, prefersReducedMotion } from '@/shared/ui/motion'

import type { LineProps } from 'recharts'

/* Recharts reads a cubic-bezier() string as well as the five names its type lists. */
const GLIDE = EASE_MOVE as LineProps['animationEasing']

/**
 * How a chart with a range picker moves: drawn once when it arrives, then
 * gliding from one range to the next.
 *
 * These charts used to be keyed by their range, so a new one threw the drawing
 * away and started again from an empty box. Recharts carries a line from its
 * old points to its new ones by itself, as long as the chart stays mounted, so
 * all this has to say is how long: the first draw takes its time, and a change
 * of range, which answers a tap, is quicker.
 *
 * `moved` is false until the range first changes, for a series that should be
 * there from the start rather than fly in.
 *
 * @param drawMs  how long the first draw takes
 */
export function useChartMotion(rangeKey: string, drawMs = 800) {
  const [seen, setSeen] = useState(rangeKey)
  const [moved, setMoved] = useState(false)
  // Set while rendering, so the new points and the new duration arrive together.
  if (seen !== rangeKey) {
    setSeen(rangeKey)
    setMoved(true)
  }
  const active = !prefersReducedMotion()
  return {
    moved,
    motion: moved
      ? { isAnimationActive: active, animationDuration: DUR_MORPH, animationEasing: GLIDE }
      : { isAnimationActive: active, animationDuration: drawMs },
  }
}
