/** The report's accent and the tints made from it (computePdfColors). */
export type PdfColors = ReturnType<typeof computePdfColors>

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function rgbToHex(r: number, g: number, b: number) {
  return (
    '#' +
    [r, g, b]
      .map(v =>
        Math.round(Math.max(0, Math.min(255, v)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

function blendWithWhite(hex: string, t: number) {
  const [r, g, b] = hexToRgb(hex)
  return rgbToHex(r * t + 255 * (1 - t), g * t + 255 * (1 - t), b * t + 255 * (1 - t))
}

function darken(hex: string, t: number) {
  const [r, g, b] = hexToRgb(hex)
  return rgbToHex(r * (1 - t), g * (1 - t), b * (1 - t))
}

function luminance(hex: string) {
  return hexToRgb(hex)
    .map(v => {
      const s = v / 255
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
    })
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
}

function darkenForWhiteText(hex: string) {
  const [r, g, b] = hexToRgb(hex)
  let factor = 1
  while (factor > 0.05) {
    const lum = luminance(rgbToHex(r * factor, g * factor, b * factor))
    if (1.05 / (lum + 0.05) >= 4.5) break
    factor -= 0.05
  }
  return rgbToHex(r * factor, g * factor, b * factor)
}

export function computePdfColors(accentHex: string) {
  const primary = darkenForWhiteText(accentHex)
  return {
    primary,
    primaryDark: darken(primary, 0.18),
    lightBg: blendWithWhite(primary, 0.15),
    borderTint: blendWithWhite(primary, 0.35),
    bgTint: blendWithWhite(primary, 0.08),
  }
}
