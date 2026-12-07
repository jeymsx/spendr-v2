import { formatAmount } from '@/shared/lib/money/currency'

import {
  INNER,
  P,
  W,
  clip,
  drawArt,
  drawBrand,
  drawConfetti,
  drawPill,
  drawRays,
  drawSign,
  drawSticker,
  drawSurface,
  drawTile,
  drawWrappedMark,
  fit,
  font,
  glow,
  rgba,
  roundRect,
  shadowed,
} from './canvasKit'
import { ART_TOP, bar, comparisonColor, frame, headline, markOf, rowTile, subline } from './pictureFrame'
import { receipt } from './pictureObjects'
import { heroAmount, keptCopy, percent, spentCopy, weeksOf } from './recapCopy'

import type { Picture } from './pictureFrame'

// ── The slides ───────────────────────────────────────────────────────────

/** The month's own slides: the opener, what went out, what was kept, and where it went. */
export const MONTH_SLIDES = {
  intro(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    drawSurface(g, c.pal, c.tone)
    drawConfetti(g, c.rand, 30)
    drawBrand(g, c.pal, c.logo, String(c.year))
    g.fillStyle = c.pal.muted
    g.font = font(500, 44)
    g.fillText(clip(g, c.name ? `${c.name}'s month in money` : 'Your month in money', INNER), P, 440)
    g.fillStyle = c.pal.ink
    g.fillText(fit(g, c.month, 600, 180, 110, INNER), P, 600)
    drawWrappedMark(g, c.pal, P + 40, 668, 84)

    drawRays(g, 540, 1140, 540)
    glow(g, 540, 1140, 360, c.pal.glow, 0.5)
    drawArt(g, c.art['wrapped-gift'], 540, 1140, 520, -6)
    drawArt(g, c.art.sparkles, 800, 900, 150, 0)
    const icons = [...r.categories.map(x => x.icon).filter(Boolean), '💸', '🛍️', '🧾'].slice(0, 3)
    drawSticker(g, c.pal, icons[0] as string, 230, 960, 132, -12)
    drawSticker(g, c.pal, icons[1] as string, 860, 1250, 118, 10)
    drawSticker(g, c.pal, icons[2] as string, 290, 1400, 104, -6)
    drawSign(g, c.pal, c.logo)
  },

  spent(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const copy = spentCopy(r, c.currency)
    frame(g, c, copy.refunds ? '🎉' : '💸', copy.label)
    const count = `${r.purchaseCount.toLocaleString('en-US')} ${r.purchaseCount === 1 ? 'purchase' : 'purchases'}`
    headline(g, c, c.hide ? count : heroAmount(copy.value, c.currency), {
      color: copy.tone === 'good' ? c.pal.good : c.pal.ink,
    })
    if (copy.line) drawPill(g, copy.line, copy.refunds ? c.pal.good : comparisonColor(r, c.pal), P, 676)

    const rows = copy.refunds
      ? [
          { label: 'Bought', value: c.money(r.purchases) },
          { label: 'Refunds', value: c.hide ? c.money(0) : `−${c.money(r.refunded)}` },
        ]
      : weeksOf(r).map(w => ({
          label: w.label.toUpperCase(),
          value: w.amount < 0 && !c.hide ? `−${c.money(-w.amount)}` : c.money(w.amount),
        }))
    const total = c.hide ? c.money(0) : r.spent < 0 ? `−${c.money(-r.spent)}` : c.money(r.spent)
    const sub = c.hide ? count : `${count} · ${c.money(r.avgPerDay)} a day`
    receipt(g, c, rows, total, sub, copy.refunds)
    drawArt(g, copy.refunds ? c.art.coin : c.art['money-with-wings'], 900, 800, 220, 14)
  },

  kept(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const copy = keptCopy(r, c.currency)
    const kept = r.net > 0
    const spentShare = r.income > 0 ? Math.max(0, r.spent) / r.income : 0
    frame(g, c, kept ? '🐷' : r.net < 0 ? '🌱' : '⚖️', copy.label)
    headline(
      g,
      c,
      c.hide
        ? kept
          ? percent(r.savingsRate ?? 0)
          : `${Math.round(spentShare * 100)}%`
        : heroAmount(copy.value, c.currency),
      {
        color: copy.tone === 'good' ? c.pal.good : c.pal.soft,
      },
    )
    subline(g, c, c.hide ? (kept ? 'of what came in, kept' : 'of what came in, spent') : (copy.line ?? ''))

    const cx = 540,
      cy = 1050,
      R = 230
    const share = kept ? Math.min(1, r.savingsRate ?? 0) : 1
    const [from, to] = kept ? ['#DCFCE7', '#4ADE80'] : ['#FFEDD5', '#FB923C']
    g.save()
    g.strokeStyle = 'rgba(255, 255, 255, 0.18)'
    g.lineWidth = 12
    const around = 2 * Math.PI * 282
    g.setLineDash([3, around / 60 - 3])
    g.beginPath()
    g.arc(cx, cy, 282, 0, Math.PI * 2)
    g.stroke()
    g.restore()
    g.lineWidth = 56
    g.strokeStyle = 'rgba(255, 255, 255, 0.18)'
    g.beginPath()
    g.arc(cx, cy, R, 0, Math.PI * 2)
    g.stroke()
    if (share > 0) {
      const grad = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R)
      grad.addColorStop(0, from)
      grad.addColorStop(1, to)
      g.save()
      g.shadowColor = rgba(to, 0.6)
      g.shadowBlur = 24
      g.strokeStyle = grad
      g.lineCap = 'round'
      g.beginPath()
      g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + share * Math.PI * 2)
      g.stroke()
      g.restore()
    }
    glow(g, cx, cy, 200, c.pal.glow, 0.4)
    if (kept) {
      drawArt(g, c.art.coin, cx, cy - 150, 100, -12)
      drawArt(g, c.art['pig-face'], cx, cy + 20, 290, 0)
    } else {
      drawArt(g, c.art['face-exhaling'], cx, cy, 300, 0)
    }
    // The label on the ring's foot.
    const label = kept ? `${percent(share)} kept` : r.net < 0 ? 'Spent it all' : 'Broke even'
    g.font = font(600, 38)
    const lw = g.measureText(label).width + 64
    g.save()
    g.translate(cx, cy + R + 8)
    g.rotate((-3 * Math.PI) / 180)
    shadowed(
      g,
      () => {
        g.fillStyle = c.pal.paper
        roundRect(g, -lw / 2, -38, lw, 76, 38)
        g.fill()
      },
      20,
      8,
      0.2,
    )
    g.fillStyle = kept ? c.pal.paperGood : c.pal.paperSoft
    g.textAlign = 'center'
    g.fillText(label, 0, 13)
    g.restore()
    g.textAlign = 'left'

    const tileW = (INNER - 24) / 2
    const left =
      r.spent > 0
        ? {
            emoji: '💸',
            art: 'cash',
            label: 'Spent',
            value: c.hide ? `${Math.round(spentShare * 100)}%` : heroAmount(r.spent, c.currency),
            tone: r.net < 0 ? ('soft' as const) : undefined,
          }
        : { emoji: '💰', art: 'moneyBag', label: 'Came in', value: c.hide ? '100%' : heroAmount(r.income, c.currency) }
    const right = kept
      ? {
          emoji: '🐷',
          art: 'piggy',
          label: 'Kept',
          value: c.hide ? percent(r.savingsRate ?? 0) : heroAmount(r.net, c.currency),
          tone: 'good' as const,
        }
      : { emoji: '💰', art: 'moneyBag', label: 'Came in', value: c.hide ? '100%' : heroAmount(r.income, c.currency) }
    drawTile(g, c.pal, left, P, 1380, tileW, 130, markOf(c, left.emoji, left.art))
    drawTile(g, c.pal, right, P + tileW + 24, 1380, tileW, 130, markOf(c, right.emoji, right.art))
  },

  categories(g: CanvasRenderingContext2D, c: Picture) {
    const r = c.recap
    const top = r.categories[0]
    frame(g, c, '🏆', 'Most went to')
    headline(g, c, top.name, { max: 120, min: 72 })
    subline(
      g,
      c,
      c.hide
        ? `${percent(top.share)} of your spending`
        : `${c.money(top.amount)} · ${percent(top.share)} of your spending`,
    )
    const room = 6
    const rows =
      r.categories.length <= room
        ? r.categories
        : [
            ...r.categories.slice(0, room - 1),
            {
              name: 'Everything else',
              icon: '🧺',
              amount: r.categories.slice(room - 1).reduce((s, x) => s + x.amount, 0),
              share: r.categories.slice(room - 1).reduce((s, x) => s + x.share, 0),
            },
          ]
    const max = Math.max(...rows.map(x => x.amount), 1)
    rows.forEach((x, i) => {
      const y = ART_TOP + i * 118
      rowTile(g, c, x.icon || '🏷️', P + 46, y + 46, i === 0)
      const tx = P + 120,
        tw = INNER - 120
      g.font = font(600, 34)
      const value = c.hide ? percent(x.share) : formatAmount(x.amount, c.currency)
      const vw = g.measureText(value).width
      g.fillStyle = i === 0 ? c.pal.ink : c.pal.muted
      g.fillText(value, W - P - vw, y + 42)
      g.font = font(600, 38)
      g.fillText(clip(g, x.name, tw - vw - 30), tx, y + 42)
      bar(g, tx, y + 66, tw, x.amount / max, i === 0 ? c.pal.ink : 'rgba(255, 255, 255, 0.6)')
    })
  },
}
