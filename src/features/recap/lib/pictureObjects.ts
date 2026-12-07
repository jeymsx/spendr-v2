import { seeded, seedOf } from './assets'
import { W, clip, drawArt, drawEmoji, font, rgba, roundRect, shadowed } from './canvasKit'

import type { Picture } from './pictureFrame'

// ── The objects the pictures draw ────────────────────────────────────────

/**
 * The receipt, printed: the month a week at a time, the total, a barcode.
 */
export function receipt(
  g: CanvasRenderingContext2D,
  c: Picture,
  rows: Array<{ label: string; value: string }>,
  total: string,
  sub: string,
  refunded: boolean,
) {
  const x = 150,
    w = 780,
    top = 790
  const rowH = 56
  const h = 40 + 76 + 46 + 28 + rows.length * rowH + 28 + 64 + 90 + 44 + 16
  const ink = c.pal.paperInk,
    muted = c.pal.paperMuted
  shadowed(
    g,
    () => {
      g.fillStyle = c.pal.paper
      g.fillRect(x, top, w, h)
    },
    40,
    16,
    0.22,
  )
  // The torn foot.
  g.fillStyle = c.pal.paper
  g.beginPath()
  for (let tx = x; tx < x + w; tx += 24) {
    g.moveTo(tx, top + h)
    g.lineTo(tx + 12, top + h + 16)
    g.lineTo(tx + 24, top + h)
  }
  g.fill()

  const ix = x + 44,
    iw = w - 88
  let y = top + 40
  /* Who printed it and when, stacked on the left the way a till prints
     them: the right-hand end is where the illustration lands, and a date
     there was half hidden under it. */
  if (c.logo) g.drawImage(c.logo, ix, y + 4, 56, 56)
  g.fillStyle = ink
  g.font = font(600, 32)
  g.fillText('S P E N D R', ix + 72, y + 28)
  g.font = font(600, 24)
  g.fillStyle = muted
  g.fillText(clip(g, `${c.month} ${c.year}`.toUpperCase(), iw - 72), ix + 72, y + 60)
  y += 76
  g.font = font(500, 28)
  g.fillText(clip(g, sub, iw), ix, y + 30)
  y += 46
  const rule = () => {
    g.save()
    g.strokeStyle = 'rgba(15, 23, 42, 0.16)'
    g.lineWidth = 4
    g.setLineDash([12, 10])
    g.beginPath()
    g.moveTo(ix, y + 14)
    g.lineTo(ix + iw, y + 14)
    g.stroke()
    g.restore()
    y += 28
  }
  rule()
  for (const row of rows) {
    g.font = font(600, 28)
    g.fillStyle = muted
    g.fillText(clip(g, row.label, iw * 0.55), ix, y + 40)
    g.font = font(600, 34)
    g.fillStyle = ink
    g.fillText(row.value, ix + iw - g.measureText(row.value).width, y + 40)
    y += rowH
  }
  rule()
  g.font = font(600, 36)
  g.fillStyle = ink
  g.fillText('TOTAL', ix, y + 46)
  g.font = font(600, 40)
  g.fillText(total, ix + iw - g.measureText(total).width, y + 46)
  y += 64
  // A barcode that is the same for the same month.
  const next = seeded(seedOf(`receipt-${c.recap.month}`))
  let bx = ix + 40
  g.fillStyle = ink
  while (bx < ix + iw - 40) {
    const bw = 3 + Math.floor(next() * 3) * 3
    if (next() > 0.2) g.fillRect(bx, y + 16, bw, 64)
    bx += bw + 5
  }
  y += 90
  g.font = font(600, 24)
  g.fillStyle = muted
  g.textAlign = 'center'
  g.fillText('T H A N K   Y O U   F O R   T R A C K I N G', x + w / 2, y + 30)
  g.textAlign = 'left'

  if (refunded) {
    g.save()
    g.translate(x + w - 200, top + h - 240)
    g.rotate((-14 * Math.PI) / 180)
    g.strokeStyle = c.pal.paperGood
    g.fillStyle = c.pal.paperGood
    g.lineWidth = 8
    g.font = font(600, 48)
    const sw = g.measureText('REFUNDED').width + 48
    roundRect(g, -sw / 2, -44, sw, 88, 14)
    g.globalAlpha = 0.9
    g.stroke()
    g.textAlign = 'center'
    g.fillText('REFUNDED', 0, 17)
    g.restore()
    g.textAlign = 'left'
  }
}

/**
 * A price tag on a string: the category's emoji, its name, the day.
 */
export function priceTag(g: CanvasRenderingContext2D, c: Picture, emoji: string, label: string, date: string) {
  const px = 770,
    py = 830
  g.save()
  g.translate(px, py)
  g.rotate((6 * Math.PI) / 180)
  const w = 300,
    h = 400,
    top = 70
  // The string, down into the hole it is threaded through.
  g.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  g.lineWidth = 5
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(0, 0)
  g.bezierCurveTo(-14, 34, 14, 72, 0, top + 52)
  g.stroke()
  shadowed(
    g,
    () => {
      g.fillStyle = c.pal.paper
      g.beginPath()
      g.moveTo(0, top)
      g.lineTo(w / 2, top + 70)
      g.lineTo(w / 2, top + h)
      g.lineTo(-w / 2, top + h)
      g.lineTo(-w / 2, top + 70)
      g.closePath()
      /* The hole the string goes through: left out of the shape rather than
       cut from the picture, which would cut through the card under it too. */
      g.moveTo(14, top + 60)
      g.arc(0, top + 60, 14, 0, Math.PI * 2)
      g.fill('evenodd')
    },
    30,
    14,
    0.24,
  )
  drawEmoji(g, emoji, 0, top + 190, 110)
  g.textAlign = 'center'
  g.font = font(600, 40)
  g.fillStyle = c.pal.paperInk
  g.fillText(clip(g, label, w - 50), 0, top + 310)
  g.font = font(600, 32)
  g.fillStyle = c.pal.paperMuted
  g.fillText(date.toUpperCase(), 0, top + 360)
  g.restore()
  g.textAlign = 'left'
}

/**
 * A loyalty card with a stamp for every visit, up to ten.
 */
export function stampCard(g: CanvasRenderingContext2D, c: Picture, count: number, emoji: string) {
  const cw = 820,
    ch = 420,
    cx = W / 2,
    cy = 1130
  const next = seeded(seedOf(`stamps-${c.recap.month}`))
  g.save()
  g.translate(cx, cy)
  g.rotate((-3 * Math.PI) / 180)
  shadowed(
    g,
    () => {
      g.fillStyle = c.pal.paper
      roundRect(g, -cw / 2, -ch / 2, cw, ch, 56)
      g.fill()
    },
    40,
    18,
    0.26,
  )
  const left = -cw / 2 + 50,
    topY = -ch / 2 + 70
  g.font = font(600, 30)
  g.fillStyle = c.pal.paperMuted
  g.fillText('L O Y A L T Y   C A R D', left, topY)
  g.font = font(600, 36)
  g.fillStyle = c.pal.deepInk
  const visits = `${count} ${count === 1 ? 'visit' : 'visits'}`
  g.fillText(visits, cw / 2 - 50 - g.measureText(visits).width, topY)
  const d = 118,
    gap = 26
  const x0 = -(5 * d + 4 * gap) / 2
  const over = count > 10 ? count - 9 : 0
  for (let i = 0; i < 10; i++) {
    const sx = x0 + (i % 5) * (d + gap) + d / 2
    const sy = topY + 50 + Math.floor(i / 5) * (d + 22) + d / 2
    const on = i < Math.min(count, 10)
    g.save()
    g.setLineDash(on ? [] : [10, 10])
    g.lineWidth = 6
    g.strokeStyle = on ? c.pal.deepInk : 'rgba(15, 23, 42, 0.18)'
    g.beginPath()
    g.arc(sx, sy, d / 2 - 4, 0, Math.PI * 2)
    if (on) {
      g.fillStyle = rgba(c.pal.glow, 0.28)
      g.fill()
    }
    g.stroke()
    g.restore()
    if (!on) continue
    g.save()
    g.translate(sx, sy)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (over && i === 9) {
      g.font = font(600, 38)
      g.fillStyle = c.pal.deepInk
      g.fillText(`+${over}`, 0, 2)
    } else {
      g.rotate(((next() * 36 - 18) * Math.PI) / 180)
      drawEmoji(g, emoji, 0, 4, 58)
    }
    g.restore()
  }
  g.restore()
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  drawArt(g, c.art['round-pushpin'], cx - cw / 2 + 60, cy - ch / 2 - 10, 150, -18)
}
