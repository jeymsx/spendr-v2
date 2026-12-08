import { achievementDef, earnedLabel } from '@/features/achievements/lib/achievements'
import { formatAmount } from '@/shared/lib/money/currency'

import {
  INNER,
  P,
  W,
  clip,
  drawArt,
  drawConfetti,
  drawEmoji,
  drawPill,
  drawRays,
  drawSticker,
  fit,
  font,
  glow,
  rgba,
  roundRect,
  shadowed,
  wrap,
} from './canvasKit'
import { ART_BOTTOM, ART_TOP, bar, frame, headline, markOf, nameHeadline, rowTile, subline } from './pictureFrame'
import { priceTag, stampCard } from './pictureObjects'
import { budgetsCopy, dayLabel, daysCopy, heroAmount, netWorthCopy, personalityOf } from './recapCopy'

import type { Picture } from './pictureFrame'

/** The slides after the money: the days, the things, the habits and who you were. */
export const DETAIL_SLIDES = {
  days(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const busiest = r.busiestDay!
    frame(g, c, '🔥', 'Your busiest day')
    drawArt(g, c.art['spiral-calendar'], W - P - 70, 560, 160, 8)
    headline(g, c, dayLabel(r.month, busiest.day))
    subline(
      g,
      c,
      c.hide ? daysCopy(r).noSpend : `${formatAmount(busiest.amount, c.currency)} spent · ${daysCopy(r).noSpend}`,
    )

    const [y, m] = r.month.split('-').map(Number)
    const lead = new Date(y, m - 1, 1).getDay()
    const weeks = Math.ceil((lead + r.daily.length) / 7)
    const gap = 14
    const head = 50
    const cell = Math.floor(Math.min((INNER - gap * 6) / 7, (ART_BOTTOM - ART_TOP - head - gap * (weeks - 1)) / weeks))
    const gridW = cell * 7 + gap * 6
    const x0 = (W - gridW) / 2
    g.font = font(600, 30)
    g.fillStyle = c.pal.muted
    g.textAlign = 'center'
    ;['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((d, i) =>
      g.fillText(d, x0 + i * (cell + gap) + cell / 2, ART_TOP + 30),
    )
    const spent = r.daily
      .filter(d => d.amount > 0)
      .map(d => d.amount)
      .sort((a, b) => a - b)
    const rank = new Map(spent.map((v, i) => [v, spent.length > 1 ? i / (spent.length - 1) : 1]))
    r.daily.forEach((d, i) => {
      const at = lead + i
      const cx = x0 + (at % 7) * (cell + gap),
        cy = ART_TOP + head + Math.floor(at / 7) * (cell + gap)
      const alpha = d.amount > 0 ? 0.22 + 0.74 * (rank.get(d.amount) ?? 0) : 0.07
      g.fillStyle = `rgba(255, 255, 255, ${alpha})`
      roundRect(g, cx, cy, cell, cell, cell * 0.28)
      g.fill()
      g.fillStyle = alpha > 0.55 ? c.pal.deepInk : c.pal.muted
      g.font = font(600, Math.round(cell * 0.32))
      g.fillText(String(d.day), cx + cell / 2, cy + cell / 2 + cell * 0.11)
      // On the day's top corner, as if stuck there.
      if (d.day === busiest.day) {
        const flame = c.marks.flame
        const s = Math.round(cell * 0.62)
        if (flame) g.drawImage(flame, cx + cell - s * 0.62, cy - s * 0.42, s, s)
        else drawEmoji(g, '🔥', cx + cell - 8, cy + 10 - cell * 0.15, Math.round(cell * 0.5))
      }
    })
    g.textAlign = 'left'
  },

  biggest(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const b = r.biggest!
    const date = dayLabel(r.month, b.day)
    frame(g, c, '🛍️', 'Biggest purchase')
    if (c.hide) {
      nameHeadline(g, c, b.description)
      subline(g, c, `${b.category} · ${date}`)
    } else {
      headline(g, c, heroAmount(b.amount, c.currency))
      subline(g, c, `${b.description} · ${date}`)
    }
    glow(g, 400, 1180, 330, c.pal.glow, 0.45)
    drawArt(g, c.art['shopping-bags'], 400, 1180, 520, -4)
    priceTag(g, c, b.icon || '🏷️', b.category, date)
  },

  goto(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const gt = r.goTo!
    frame(g, c, '📍', 'Your go-to')
    nameHeadline(g, c, gt.label)
    subline(g, c, c.hide ? `${gt.count} times` : `${gt.count} times · ${c.money(gt.amount)}`)
    stampCard(g, c, gt.count, gt.icon || '⭐')
  },

  budgets(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const b = r.budgets!
    const copy = budgetsCopy(r)!
    frame(g, c, '🎯', 'Budgets')
    drawArt(g, b.under === 0 ? c.art['face-exhaling'] : c.art.bullseye, W - P - 80, 560, 180, 6)
    headline(g, c, copy.value, { max: 150, min: 90 })
    subline(g, c, copy.line)
    b.rows.slice(0, 5).forEach((x, i) => {
      const y = ART_TOP + 10 + i * 142
      rowTile(g, c, x.icon || '🏷️', P + 46, y + 46)
      const tx = P + 120,
        tw = INNER - 120
      g.font = font(600, 26)
      const over = x.over ? 'OVER' : ''
      const ow = over ? g.measureText(over).width : 0
      if (over) {
        g.fillStyle = c.pal.soft
        g.fillText(over, W - P - ow, y + 32)
      }
      g.fillStyle = c.pal.ink
      g.font = font(600, 36)
      g.fillText(clip(g, x.name, tw - ow - 24), tx, y + 34)
      bar(g, tx, y + 56, tw, x.limit > 0 ? x.spent / x.limit : 1, x.over ? c.pal.soft : c.pal.good)
      g.font = font(500, 30)
      g.fillStyle = x.over ? c.pal.soft : c.pal.muted
      const pct = x.limit > 0 ? Math.round((x.spent / x.limit) * 100) : 100
      g.fillText(
        clip(
          g,
          c.hide
            ? `${pct}% of the budget`
            : `${formatAmount(x.spent, c.currency)} of ${formatAmount(x.limit, c.currency)}`,
          tw,
        ),
        tx,
        y + 112,
      )
    })
  },

  networth(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const nw = r.netWorth!
    const copy = netWorthCopy(r, c.currency)!
    const up = nw.change > 0
    frame(g, c, up ? '📈' : '📉', copy.label)
    const pct = nw.start > 0 ? Math.round(Math.abs(nw.change / nw.start) * 100) : null
    headline(g, c, c.hide ? `${up ? 'Up' : 'Down'}${pct != null ? ` ${pct}%` : ''}` : heroAmount(nw.end, c.currency))
    drawPill(
      g,
      c.hide ? `Since ${dayLabel(r.month, 1)}` : `${up ? '↑' : '↓'} ${copy.line}`,
      up ? c.pal.good : c.pal.soft,
      P,
      676,
    )

    const stroke = up ? c.pal.good : c.pal.soft
    const top = 880,
      bottom = 1400,
      x0 = P,
      x1 = W - P
    const vals = nw.series.map(s => s.value)
    const lo = Math.min(...vals),
      hi = Math.max(...vals),
      span = hi - lo || 1
    const pts = nw.series.map((s, i) => [
      nw.series.length > 1 ? x0 + (i / (nw.series.length - 1)) * (x1 - x0) : (x0 + x1) / 2,
      top + (1 - (s.value - lo) / span) * (bottom - top),
    ])
    const area = g.createLinearGradient(0, top, 0, bottom)
    area.addColorStop(0, rgba(stroke, 0.42))
    area.addColorStop(1, rgba(stroke, 0))
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.lineTo(pts[pts.length - 1][0], bottom)
    g.lineTo(pts[0][0], bottom)
    g.closePath()
    g.fillStyle = area
    g.fill()
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.strokeStyle = stroke
    g.lineWidth = 8
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.stroke()
    const [ex, ey] = pts[pts.length - 1]
    g.fillStyle = stroke
    g.beginPath()
    g.arc(ex, ey, 24, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = c.pal.paper
    g.beginPath()
    g.arc(ex, ey, 14, 0, Math.PI * 2)
    g.fill()
    drawArt(
      g,
      up ? c.art.rocket : c.art['chart-decreasing'],
      Math.min(ex, x1 - 90),
      Math.max(ey - 120, top - 60),
      200,
      0,
    )
    g.font = font(500, 32)
    g.fillStyle = c.pal.muted
    g.fillText(dayLabel(r.month, nw.series[0]?.day ?? 1), x0, bottom + 60)
    const end = dayLabel(r.month, nw.series[nw.series.length - 1]?.day ?? r.days)
    g.fillText(end, x1 - g.measureText(end).width, bottom + 60)
  },

  badges(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const n = r.badges.length
    const defs = r.badges.map(b => achievementDef(b.key) ?? { ...b, blurb: '' })
    frame(g, c, '🏅', earnedLabel(r.badges.map(b => b.key)))
    drawConfetti(g, c.rand, 24)
    headline(g, c, n === 1 ? defs[0].name : 'Look at you go', { max: 120, min: 72 })
    subline(g, c, n === 1 && defs[0].blurb ? defs[0].blurb : `Earned in ${c.month}`)
    drawRays(g, 540, 1140, 560)
    const shown = defs.slice(0, 6)
    const cols = Math.min(3, shown.length)
    const size = cols === 1 ? 380 : cols === 2 ? 320 : 250
    const rows = Math.ceil(shown.length / cols)
    const gapX = 50,
      rowH = size + 90
    const y0 = 1140 - (rows * rowH) / 2 + 20
    shown.forEach((b, i) => {
      const row = Math.floor(i / cols),
        inRow = Math.min(cols, shown.length - row * cols)
      const rowW = inRow * size + (inRow - 1) * gapX
      const x = (W - rowW) / 2 + (i % cols) * (size + gapX)
      const y = y0 + row * rowH
      const img = c.badges[i]
      if (img) drawArt(g, img, x + size / 2, y + size / 2, size, 0)
      if (n > 1) {
        g.font = font(600, 34)
        g.fillStyle = c.pal.ink
        g.textAlign = 'center'
        g.fillText(clip(g, b.name, size + 30), x + size / 2, y + size + 50)
        g.textAlign = 'left'
      }
    })
    drawArt(g, c.art['glowing-star'], 170, 860, 130, 0)
    drawArt(g, c.art.sparkles, W - 170, 1440, 120, 0)
  },

  personality(g: CanvasRenderingContext2D, c: Picture) {
    const p = personalityOf(c.recap)
    frame(g, c, '✨', 'Your money personality')
    drawConfetti(g, c.rand, 30)

    /* Laid out from the foot up, as the slide wraps it: the facts as paper
       pills in rows - every one of them, however many rows that takes - the
       line over them, the name over that, and the drawing in what is left. */
    const PILL_H = 76,
      PILL_GAP = 16,
      ROW_GAP = 14
    g.font = font(600, 32)
    const rows: Array<Array<{ emoji: string; art?: string; text: string; w: number }>> = []
    for (const t of p.traits) {
      const text = clip(g, t.text, INNER - 108)
      const pill = { emoji: t.emoji, art: t.art, text, w: 108 + g.measureText(text).width }
      const row = rows[rows.length - 1]
      const used = row ? row.reduce((s, x) => s + x.w + PILL_GAP, 0) : 0
      if (row && used + pill.w <= INNER) row.push(pill)
      else rows.push([pill])
    }
    const pillsTop = 1532 - (rows.length ? rows.length * PILL_H + (rows.length - 1) * ROW_GAP : 0)
    g.font = font(500, 40)
    const lines = wrap(g, p.line, INNER, 2)
    const lineY = pillsTop - 46 - (lines.length - 1) * 50
    const nameY = lineY - 70

    // The drawing: centred between the chip and the name, as large as fits.
    const top = 520,
      bottom = nameY - 130
    const size = Math.min(460, bottom - top)
    const cy = (top + bottom) / 2
    drawRays(g, 540, cy, size * 1.08)
    glow(g, 540, cy, size * 0.72, c.pal.glow, 0.5)
    drawArt(g, c.art[p.art], 540, cy, size, -4)
    drawSticker(g, c.pal, p.emoji, 540 + size * 0.6, cy - size * 0.45, 150, 10)

    g.fillStyle = c.pal.ink
    g.textAlign = 'center'
    g.fillText(fit(g, p.name, 600, 130, 80, INNER), W / 2, nameY)
    g.font = font(500, 40)
    g.fillStyle = c.pal.muted
    lines.forEach((l, i) => g.fillText(l, W / 2, lineY + i * 50))
    g.textAlign = 'left'

    rows.forEach((row, ri) => {
      const rowW = row.reduce((s, x) => s + x.w, 0) + (row.length - 1) * PILL_GAP
      let x = (W - rowW) / 2
      const y = pillsTop + ri * (PILL_H + ROW_GAP)
      for (const t of row) {
        shadowed(
          g,
          () => {
            g.fillStyle = c.pal.paper
            roundRect(g, x, y, t.w, PILL_H, PILL_H / 2)
            g.fill()
          },
          18,
          6,
          0.16,
        )
        const mark = markOf(c, t.emoji, t.art)
        if (mark) g.drawImage(mark, x + 18, y + 12, 52, 52)
        else drawEmoji(g, t.emoji, x + 28, y + 40, 34, 'left')
        g.font = font(600, 32)
        g.fillStyle = c.pal.deepInk
        g.fillText(t.text, x + 80, y + 50)
        x += t.w + PILL_GAP
      }
    })
  },
}
