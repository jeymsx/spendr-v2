import { MONTH_NAMES } from '@/features/recap/lib/recap'
import { fmt } from '@/shared/lib/money/money'

/*
 * What the yearly Wrapped's slides share: the curves and timing of their
 * motion, and how they write a figure or a day (YearSlides.tsx has the look).
 */

export const EASE_OUT: [number, number, number, number] = [0.3, 0.95, 0.85, 1]
// Slow off the mark, quick through the middle, settling on the last number.
export const EASE_COUNT: [number, number, number, number] = [0.83, 0, 0.17, 1]
export const COUNT_S = 1.95
export const COUNT_DELAY = 0.35
// When the words under a counted figure come in: near the count's end.
export const AFTER_COUNT = COUNT_DELAY + COUNT_S * 0.73

/** A year is read in whole pesos: "₱68,554", never "₱68,554.00". */
export const money = (v: number, code: string) => fmt(Math.round(v), code).replace(/[.,]00$/, '')

/** The big number's size: as large as fits a phone. */
export function heroSize(text: string) {
  const n = String(text).length
  return n <= 4 ? 'text-112' : n <= 7 ? 'text-88' : n <= 9 ? 'text-64' : 'text-56'
}

/** "March 14" from "2026-03-14". */
export function dayName(day: string) {
  const [, m, d] = day.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${d}`
}

/* Reduce motion turns all of this into a plain appearance (MotionConfig in
   StoryShell). */
export const RISE = {
  hidden: { opacity: 0, y: 40, filter: 'blur(6px)' },
  shown: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.65, ease: EASE_OUT } },
}

/** The hairline between a list's rows: the key, faint. */
export const RULE = (key: string) => ({ borderTop: `1px solid ${key}33` })
