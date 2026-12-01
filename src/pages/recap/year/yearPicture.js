import { H, INNER, P, W, ellipseGlow, fit, font, loadFonts, loadGlass, loadImage, makeCanvas, roundRect, toPng, clip } from '../canvasKit'
import { LOGO_LARGE, artSvg } from '../assets'
import { fmtHidden } from '../../../lib/money'
import { heroAmount, percent } from '../../../lib/recapCopy'
import { YEAR_TONES } from './yearTheme'

/**
 * The yearly Wrapped as one picture to share: 1080 by 1920, a story's size.
 * The summary slide, drawn: the year's colour, the amount kept (or spent),
 * and four rows - the personality, the top category, the go-to place, the
 * days logged - each with its glass picture. Hide amounts takes every peso
 * out, the same as the monthly picture's switch.
 *
 * @param {object} input
 * @param {import('./yearData').YearWrapped} input.y
 * @param {string} input.currency
 * @param {boolean} [input.hideAmounts]
 * @returns {Promise<Blob>}
 */
export async function renderYearPicture({ y, currency, hideAmounts = false }) {
  const t = YEAR_TONES.summary
  const r = y.recap
  const kept = r.net > 0
  const money = (/** @type {number} */ v) => (hideAmounts ? fmtHidden(currency) : heroAmount(v, currency))
  const rows = [
    { label: 'I was', value: y.personality.top.name, art: y.personality.top.art },
    r.categories[0] ? { label: 'Top category', value: `${r.categories[0].name}, ${percent(r.categories[0].share)}`, art: 'receipt' } : null,
    r.goTo ? { label: 'Go-to place', value: `${r.goTo.label}, ${r.goTo.count} visits`, art: 'pin' } : null,
    { label: 'Days logged', value: `${r.daysLogged} of ${r.trackedDays}`, art: 'flame' },
  ].filter(Boolean)

  const hero = money(kept ? r.net : r.spent)
  const words = [`My ${r.year} in Spendr`, kept ? 'Kept' : 'Spent', hero, ...rows.map(x => `${x?.label}${x?.value}`)].join(' ')
  const ART = 200
  const [, logo, ...arts] = await Promise.all([
    loadFonts(words),
    loadImage(LOGO_LARGE),
    ...rows.map(x => loadGlass(artSvg(/** @type {any} */ (x).art, t.art, 0, ART), ART)),
  ])

  const { canvas, g } = makeCanvas()
  g.fillStyle = t.base
  g.fillRect(0, 0, W, H)
  ellipseGlow(g, W * 0.12, 0, W * 0.95, H * 0.6, [[0, t.light], [1, 'rgba(0,0,0,0)']])
  ellipseGlow(g, W, H, W * 0.95, H * 0.7, [[0, t.deep], [1, 'rgba(0,0,0,0)']])

  g.fillStyle = '#ffffff'
  if (logo) {
    g.save()
    roundRect(g, P, 150, 96, 96, 26)
    g.clip()
    g.drawImage(logo, P, 150, 96, 96)
    g.restore()
  }
  g.font = font('600', 44)
  g.fillText(`My ${r.year} in Spendr`, P + 124, 214)

  g.font = font('600', 48)
  g.globalAlpha = 0.9
  g.fillText(kept ? `Kept in ${r.year}` : `Spent in ${r.year}`, P, 460)
  g.globalAlpha = 1
  g.fillText(fit(g, hero, '700', 200, 96, INNER), P, 640)
  if (kept && r.savingsRate != null) {
    g.font = font('500', 44)
    g.globalAlpha = 0.9
    g.fillText(`${percent(r.savingsRate)} of everything that came in`, P, 730)
    g.globalAlpha = 1
  }

  let top = 880
  rows.forEach((row, i) => {
    if (!row) return
    g.globalAlpha = 0.85
    g.font = font('500', 40)
    g.fillText(row.label, P, top + 60)
    g.globalAlpha = 1
    g.font = font('700', 64)
    g.fillText(clip(g, row.value, INNER - ART - 60), P, top + 140)
    const img = arts[i]
    if (img) {
      g.save()
      g.globalAlpha = 0.16
      roundRect(g, W - P - ART, top, ART, ART, 48)
      g.fill()
      g.restore()
      g.drawImage(/** @type {CanvasImageSource} */ (img), W - P - ART + 20, top + 20, ART - 40, ART - 40)
    }
    top += ART + 50
  })

  return toPng(canvas)
}

/** What the picture is saved as. @param {number} year */
export const yearPictureName = (year) => `spendr-wrapped-${year}.png`

