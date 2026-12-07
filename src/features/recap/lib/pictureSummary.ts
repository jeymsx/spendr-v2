import {
  H,
  INNER,
  P,
  W,
  clip,
  cssLinear,
  drawArt,
  drawBrand,
  drawEmoji,
  drawPill,
  drawSign,
  drawSurface,
  drawTile,
  drawWrappedMark,
  ellipseGlow,
  fit,
  font,
  glow,
  roundRect,
  shadowed,
} from './canvasKit'
import { markOf } from './pictureFrame'
import { appLook } from './pictureLooks'
import { summaryHero, summaryTiles } from './recapCopy'

import type { Picture } from './pictureFrame'
import type { Look } from './pictureLooks'

export const SUMMARY_SLIDE = {
  /**
   * The month on one card. In colour it is the story's own last card, plain -
   * no confetti, nothing below the fold - so the figures are the picture. In
   * any other look it is Spendr's own screen (summaryInLook).
   */
  summary(g: CanvasRenderingContext2D, c: Picture) {
    if (c.look && c.look !== 'colour') {
      summaryInLook(g, c, appLook(c.look, c.pal))
      return
    }
    const r = c.recap
    const hero = summaryHero(r, c.currency, { hideAmounts: c.hide })
    const tiles = summaryTiles(r, c.currency, { hideAmounts: c.hide })
    drawSurface(g, c.pal, c.tone)
    drawBrand(g, c.pal, c.logo, String(c.year))

    // The gift, beside the title.
    glow(g, 862, 500, 250, '#FFFFFF', 0.3)
    drawArt(g, c.art['wrapped-gift'], 862, 500, 300, 8)
    drawArt(g, c.art.sparkles, 740, 345, 96, -6)

    // Whose month, which month, and the label over its foot.
    const titleW = 600
    g.fillStyle = c.pal.muted
    g.font = font(500, 44)
    g.fillText(clip(g, c.name ? `${c.name}'s` : 'My', titleW), P, 440)
    g.fillStyle = c.pal.ink
    g.fillText(fit(g, c.month, 600, 150, 88, titleW), P, 578)
    drawWrappedMark(g, c.pal, P + 36, 640, 80)

    // What it came to.
    g.fillStyle = c.pal.muted
    g.font = font(500, 40)
    g.fillText(hero.label, P, 806)
    g.fillStyle = c.pal.ink
    g.fillText(fit(g, hero.value, 600, 156, 80, INNER), P, 948)
    if (hero.line) drawPill(g, hero.line, c.pal.ink, P, 976)

    // The tiles: the slide's own, two by three.
    const tileW = (INNER - 24) / 2
    tiles.forEach((t, i) =>
      drawTile(
        g,
        c.pal,
        t,
        P + (i % 2) * (tileW + 24),
        1084 + Math.floor(i / 2) * 156,
        tileW,
        136,
        markOf(c, t.emoji, t.art),
      ),
    )

    drawSign(g, c.pal, c.logo)
  },
}

// ── The summary in Spendr's own looks ────────────────────────────────────

/**
 * Where the app looks put things: the colour card's order, a little closer
 * together, to make room for the wallet around the figure.
 */
const LOOK_Y = { name: 428, month: 566, mark: 628, hero: 736, sign: 1590 }
const LOOK_TILE = { h: 120, gap: 16 }

/**
 * The summary on one of Spendr's own screens.
 */
function summaryInLook(g: CanvasRenderingContext2D, c: Picture, L: Look) {
  const r = c.recap
  const hero = summaryHero(r, c.currency, { hideAmounts: c.hide })
  const tiles = summaryTiles(r, c.currency, { hideAmounts: c.hide })

  g.fillStyle = L.ground
  g.fillRect(0, 0, W, H)
  for (const [x, y, rx, ry, stops] of L.glows) ellipseGlow(g, x * W, y * H, rx * W, ry * H, stops)

  lookBrand(g, L, c.logo, String(c.year))

  // The gift, beside the title.
  if (L.giftGlow) glow(g, 862, 490, 260, c.pal.accent, L.giftGlow)
  drawArt(g, c.art['wrapped-gift'], 862, 490, 300, 8)
  drawArt(g, c.art.sparkles, 740, 335, 96, -6)

  // Whose month, which month, and the label over its foot.
  const titleW = 600
  g.fillStyle = L.muted
  g.font = font(500, 44)
  g.fillText(clip(g, c.name ? `${c.name}'s` : 'My', titleW), P, LOOK_Y.name)
  g.fillStyle = L.ink
  g.fillText(fit(g, c.month, 600, 150, 88, titleW), P, LOOK_Y.month)
  drawWrappedMark(g, { ...c.pal, paper: L.mark.paper, deepInk: L.mark.ink }, P + 36, LOOK_Y.mark, 80)

  const foot = lookHero(g, c, L, hero, LOOK_Y.hero)

  // The tiles, as the app's cards.
  const tileW = (INNER - 24) / 2
  const step = LOOK_TILE.h + LOOK_TILE.gap
  tiles.forEach((t, i) =>
    lookTile(
      g,
      L,
      t,
      P + (i % 2) * (tileW + 24),
      foot + 24 + Math.floor(i / 2) * step,
      tileW,
      LOOK_TILE.h,
      markOf(c, t.emoji, t.art),
    ),
  )

  drawSign(g, { ...c.pal, paper: '#FFFFFF', muted: L.muted }, c.logo, LOOK_Y.sign, L.logoRim ?? undefined)
}

/**
 * What the month came to, on the wallet Home keeps your net worth in: its
 * leather, its light from above and the shade settling into its base, and
 * the saddle stitching inset from its edge - or, in Lights out, the plain
 * panel the flat look makes of it. Returns its foot.
 */
function lookHero(
  g: CanvasRenderingContext2D,
  c: Picture,
  L: Look,
  hero: { label: string; value: string; line: string | null },
  top: number,
) {
  const x = P,
    w = INNER
  const h = hero.line ? 361 : 281
  // The wallet's corners: tighter at the foot, a billfold rather than a card.
  const outline = (inset: number) =>
    roundRect(g, x + inset, top + inset, w - inset * 2, h - inset * 2, 72 - inset, 52 - inset)
  if (L.wallet) {
    shadowed(
      g,
      () => {
        g.fillStyle = c.tone.deep
        outline(0)
        g.fill()
      },
      48,
      22,
      L.lift,
    )
    g.save()
    outline(0)
    g.clip()
    g.fillStyle = cssLinear(g, 165, x, top, w, h, [
      [0, c.tone.light],
      [1, c.tone.deep],
    ])
    g.fillRect(x, top, w, h)
    ellipseGlow(g, x + w / 2, top - h * 0.12, w * 1.25, h * 0.72, [
      [0, 'rgba(255, 255, 255, 0.2)'],
      [0.68, 'rgba(255, 255, 255, 0)'],
    ])
    const settle = g.createLinearGradient(0, top, 0, top + h)
    settle.addColorStop(0.34, 'rgba(0, 0, 0, 0)')
    settle.addColorStop(1, 'rgba(0, 0, 0, 0.2)')
    g.fillStyle = settle
    g.fillRect(x, top, w, h)
    // The rim's catch of light along the top.
    g.fillStyle = 'rgba(255, 255, 255, 0.18)'
    g.fillRect(x, top, w, 3)
    g.restore()
    g.save()
    g.setLineDash([10, 8])
    g.lineWidth = 2.5
    g.strokeStyle = 'rgba(255, 255, 255, 0.34)'
    outline(26)
    g.stroke()
    g.restore()
  } else {
    g.fillStyle = '#1C1C1F'
    outline(0)
    g.fill()
    g.lineWidth = 2
    g.strokeStyle = 'rgba(255, 255, 255, 0.09)'
    outline(1)
    g.stroke()
  }

  const tx = x + 60
  const room = w - 120
  g.fillStyle = L.wallet ? c.pal.muted : L.muted
  g.font = font(500, 40)
  g.fillText(clip(g, hero.label, room), tx, top + 81)
  g.fillStyle = '#FFFFFF'
  g.fillText(fit(g, hero.value, 600, 140, 80, room), tx, top + 213)
  if (hero.line) {
    g.font = font(600, 34)
    const line = clip(g, hero.line, room - 64)
    const pillW = g.measureText(line).width + 64
    g.fillStyle = L.pill.fill
    roundRect(g, tx, top + 241, pillW, 68, 34)
    g.fill()
    g.fillStyle = L.pill.text
    g.fillText(line, tx + 32, top + 287)
  }
  return top + h
}

/**
 * Spendr's mark and name, and the year on a pill - drawBrand, in a look.
 */
function lookBrand(g: CanvasRenderingContext2D, L: Look, logo: HTMLImageElement | null, pill: string) {
  shadowed(
    g,
    () => {
      g.fillStyle = '#FFFFFF'
      roundRect(g, P, 262, 80, 80, 24)
      g.fill()
    },
    24,
    8,
    L.lift,
  )
  if (logo) g.drawImage(logo, P + 8, 270, 64, 64)
  g.fillStyle = L.ink
  g.font = font(600, 46)
  g.fillText('Spendr', P + 104, 318)
  g.font = font(500, 34)
  const text = clip(g, pill, 420)
  const pillW = g.measureText(text).width + 52
  g.fillStyle = L.year.fill
  roundRect(g, W - P - pillW, 272, pillW, 60, 30)
  g.fill()
  g.lineWidth = 2
  g.strokeStyle = L.year.stroke
  roundRect(g, W - P - pillW + 1, 273, pillW - 2, 58, 29)
  g.stroke()
  g.fillStyle = L.year.text
  g.textAlign = 'center'
  g.fillText(text, W - P - pillW / 2, 314)
  g.textAlign = 'left'
}

/**
 * A figure on one of the app's cards - drawTile, in a look.
 */
function lookTile(
  g: CanvasRenderingContext2D,
  L: Look,
  t: { emoji: string; label: string; value: string; tone?: 'good' | 'soft' },
  x: number,
  y: number,
  w: number,
  h: number,
  img: CanvasImageSource | null,
) {
  const R = 36
  g.save()
  if (L.card.shadow) {
    g.shadowColor = L.card.shadow
    g.shadowBlur = 24
    g.shadowOffsetY = 6
  }
  g.fillStyle = L.card.fill
  roundRect(g, x, y, w, h, R)
  g.fill()
  g.restore()
  if (L.card.rim) {
    g.save()
    roundRect(g, x, y, w, h, R)
    g.clip()
    g.fillStyle = L.card.rim
    g.fillRect(x, y + 2, w, 2.5)
    g.restore()
  }
  g.lineWidth = 2
  g.strokeStyle = L.card.stroke
  roundRect(g, x + 1, y + 1, w - 2, h - 2, R - 1)
  g.stroke()
  if (img) g.drawImage(img, x + 16, y + h / 2 - 46, 92, 92)
  else drawEmoji(g, t.emoji, x + 28, y + h / 2 + 3, 60, 'left')
  const tx = x + 118
  const room = w - 118 - 28
  g.fillStyle = L.label
  g.font = font(600, 26)
  g.fillText(clip(g, t.label.toUpperCase(), room), tx, y + h / 2 - 14)
  g.fillStyle = t.tone === 'good' ? L.good : t.tone === 'soft' ? L.soft : L.ink
  g.fillText(fit(g, t.value, 600, 46, 30, room), tx, y + h / 2 + 34)
}
