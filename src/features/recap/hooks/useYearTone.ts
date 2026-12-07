import { useSlide } from '@/features/recap/components/Parts'
import { YEAR_GROUND, YEAR_TEXT } from '@/features/recap/lib/year/yearTheme'

import type { YearTone } from '@/features/recap/lib/year/yearTheme'

/** The slide's key colour and what goes with it. */
export function useYearTone() {
  const { tone, currency, pal } = useSlide()
  const t = tone as YearTone
  return { key: t.key ?? YEAR_TEXT, ink: t.ink ?? YEAR_GROUND, currency, hue: pal.accent }
}
