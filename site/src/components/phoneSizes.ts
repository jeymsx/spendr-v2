/**
 * A phone's screen is narrower than the phone: the bezel takes 3.4% of the
 * phone's width on each side (.phone in styles/global.css). Callers know the
 * phone's width, so they give that, and this turns each width in a `sizes`
 * list into the screen's, which is what the capture is drawn at. Without it
 * the browser picked a file a size up from the one it needed.
 *
 * "(min-width: 1024px) 260px, 46vw" becomes
 * "(min-width: 1024px) 242.3px, calc(46vw * 0.932)".
 */
// 1 - 2 x 0.034, written out so the sizes lists read cleanly.
export const SCREEN_OF_PHONE = 0.932

export function screenSizes(phoneSizes: string): string {
  return phoneSizes
    .split(/,(?![^(]*\))/)
    .map(part => {
      const m = part.trim().match(/^(\(.*\)\s+)?(.+)$/)
      if (!m) return part.trim()
      const [, media = '', width] = m
      const px = width.match(/^([\d.]+)px$/)
      if (px) return `${media}${Math.round(Number(px[1]) * SCREEN_OF_PHONE * 10) / 10}px`
      return `${media}calc(${width} * ${SCREEN_OF_PHONE})`
    })
    .join(', ')
}

/**
 * Widths to make of a phone capture: close enough together that whatever a
 * screen asks for (its CSS width times its pixel ratio) is met by a file at
 * most about a tenth bigger.
 */
export const PHONE_WIDTHS = [240, 280, 320, 360, 400, 440, 480, 560, 640, 720, 800, 960]
