import { fade } from '@/features/recap/lib/year/yearTheme'

import type { YearTone } from '@/features/recap/lib/year/yearTheme'

/**
 * Feathered noise, as a picture: an SVG turbulence filter, so the grain is
 * drawn by the browser at any size and costs no image file. A data: URI is
 * allowed by the app's Content Security Policy (img-src data:).
 */
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>',
)}")`

export interface YearGlowProps {
  tone: YearTone
}

/**
 * A year slide's background: the near-black ground, a film grain over it,
 * and the slide's two colours glowing in from the top and bottom edges,
 * each drifting slowly on its own loop (index.css, yearDrift*).
 *
 * Blurred ellipses bigger than the screen, so their edges are never seen,
 * moved by transform alone. Reduce motion holds them still.
 */
export default function YearGlow({ tone }: YearGlowProps) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: tone.base }} aria-hidden="true">
      <div
        className="year-drift-top absolute left-[-30%] right-[-30%] top-[-22%] h-[46%] rounded-[50%]"
        style={{
          background: `radial-gradient(closest-side, ${fade(tone.light, 0.95)}, ${fade(tone.light, 0.35)} 55%, ${fade(tone.light, 0)})`,
          filter: 'blur(28px)',
        }}
      />
      <div
        className="year-drift-bottom absolute left-[-30%] right-[-30%] bottom-[-24%] h-[48%] rounded-[50%]"
        style={{
          background: `radial-gradient(closest-side, ${fade(tone.deep, 0.95)}, ${fade(tone.deep, 0.35)} 55%, ${fade(tone.deep, 0)})`,
          filter: 'blur(28px)',
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.07] mix-blend-overlay"
        style={{ backgroundImage: GRAIN, backgroundSize: '180px 180px' }}
      />
    </div>
  )
}
