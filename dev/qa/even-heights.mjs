// Things side by side are the same height, on the same line, on every screen:
// a search bar and the filter beside it, a chip and the button after it, two
// tags on one row. And the rows of a page's lists agree: with the same number
// of lines they are the same height, wherever on the page the list is. Why:
// the owner kept finding pairs a few pixels apart, which nobody chose.
//
// And two things about what is inside: a row's words and its figure are both
// in the middle of it, and a button has room between it and its card's edge.
// Why: the owner found figures riding high in the design system's own rows,
// and buttons touching the top of their box.
//
// The switches (W, THEME, SHEETS, ONLY, PART, SHOTS) are walk.mjs's.
// ROWS=1 also prints what every list row on every page is made of.
/* global document, window, location, getComputedStyle */
import { walkApp } from './walk.mjs'

/* Runs in the page. */
function findUneven() {
  const out = []
  const css = el => getComputedStyle(el)
  const shown = el => {
    if (!el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) return false
    if (el.closest('.sr-only, [inert], [data-uneven-ok]')) return false
    const r = el.getBoundingClientRect()
    return r.width > 4 && r.height > 4
  }
  const alpha = c => {
    if (!c || c === 'transparent') return 0
    const m = c.match(/^(?:rgba?|color|oklab|oklch|lab|lch)\((.*)\)$/)
    if (!m) return 1
    const a = m[1].includes('/') ? m[1].split('/')[1] : m[1].split(',').length === 4 ? m[1].split(',')[3] : '1'
    return a.includes('%') ? parseFloat(a) / 100 : parseFloat(a)
  }
  /* Drawn: it has an edge someone can see, so its height can be compared. */
  const drawn = el => {
    const c = css(el)
    return (
      alpha(c.backgroundColor) > 0.01 ||
      c.backgroundImage !== 'none' ||
      (parseFloat(c.borderTopWidth) > 0 && alpha(c.borderTopColor) > 0.01 && c.borderTopStyle !== 'none')
    )
  }
  const words = el =>
    (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.tagName)
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 28)
  // A floating layer is over the page, not beside it.
  const layer = el => el.closest('.sheet-panel, .d-drawer, .d-pop, [role="dialog"], [role="menu"]')
  const open = [...document.querySelectorAll('.sheet-panel, .d-drawer, .d-pop, [role="menu"]')].filter(shown).at(-1)
  // Nor is the bar at the foot, which the page scrolls under.
  const fixed = el => {
    for (let p = el; p && p !== open; p = p.parentElement) if (css(p).position === 'fixed') return true
    return false
  }
  const here = el => shown(el) && (open ? open.contains(el) : !layer(el) && !fixed(el))

  // ── Controls side by side ──
  const frames = new Set()
  for (const el of document.querySelectorAll(
    'button, a, input, select, textarea, [role="radiogroup"], [role="group"], [role="tablist"], [role="button"]',
  )) {
    if (!here(el) || el.closest('svg, table, [data-calendar], .recharts-wrapper')) continue
    let f = el
    // A bare input or a segment is drawn by what holds it.
    for (let up = 0; f && up < 4 && !drawn(f); up++) f = f.parentElement
    const track = el.closest('[role="radiogroup"], [role="tablist"]')
    if (track && drawn(track)) f = track
    if (!f || !drawn(f)) continue
    const r = f.getBoundingClientRect()
    if (r.height > 60 || r.height < 14) continue
    frames.add(f)
  }
  const list = [...frames]
    .filter(f => ![...frames].some(g => g !== f && g.contains(f)))
    .map(f => ({ f, r: f.getBoundingClientRect() }))
  const seen = new Set()
  const say = text => {
    if (!seen.has(text)) out.push(text)
    seen.add(text)
  }
  for (const a of list)
    for (const b of list) {
      const gap = b.r.left - a.r.right
      if (a === b || gap < -1 || gap > 40) continue
      const overlap = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      if (overlap < Math.min(a.r.height, b.r.height) * 0.5) continue
      if (
        list.some(
          c =>
            c !== a &&
            c !== b &&
            c.r.left >= a.r.right - 1 &&
            c.r.right <= b.r.left + 1 &&
            c.r.top < a.r.bottom &&
            c.r.bottom > a.r.top,
        )
      )
        continue
      const by = Math.abs(a.r.height - b.r.height)
      const off = Math.abs((a.r.top + a.r.bottom - b.r.top - b.r.bottom) / 2)
      const pair = `"${words(a.f)}" ${Math.round(a.r.height)}px beside "${words(b.f)}" ${Math.round(b.r.height)}px`
      if (by > 1) say(pair)
      else if (off > 1) say(`${pair}, ${off.toFixed(1)}px off its line`)
    }

  // ── Room round a button ──
  for (const { f, r } of list) {
    const card = f.parentElement?.closest('.card, .card-solid, .d-panel, .d-pop')
    if (!card || !drawn(card) || ['absolute', 'fixed', 'sticky'].includes(css(f).position)) continue
    const c = card.getBoundingClientRect()
    const gaps = { top: r.top - c.top, right: c.right - r.right, bottom: c.bottom - r.bottom, left: r.left - c.left }
    // As wide as the card, it is part of the card: a row, a foot.
    if (r.width > c.width - 4) continue
    for (const [side, gap] of Object.entries(gaps))
      if (gap > -1 && gap < 8) say(`"${words(f)}" is ${gap.toFixed(0)}px from the ${side} of its card`)
  }

  // ── Fields stacked in a form ──
  // As wide as each other and close: one column of answers, so one height.
  const stack = [...document.querySelectorAll('button, input, select, [role="radiogroup"]')]
    .filter(el => here(el) && !el.closest('svg, [data-calendar], .card, .d-panel, .sheet-list'))
    .map(el => {
      let f = el.closest('[role="radiogroup"]') ?? el
      for (let up = 0; f && up < 4 && !drawn(f); up++) f = f.parentElement
      return f
    })
    .filter((f, i, all) => f && drawn(f) && all.indexOf(f) === i)
    // A field of two lines is a row's 64px, whatever is around it.
    .map(f => ({ f, r: f.getBoundingClientRect(), twoLines: f.innerText?.includes('\n') }))
    .filter(
      ({ r, twoLines }) =>
        r.height >= 32 && r.height <= 84 && r.width > 200 && !(twoLines && Math.abs(r.height - 64) <= 1),
    )
  for (const a of stack)
    for (const b of stack) {
      const gap = b.r.top - a.r.bottom
      if (a === b || gap < 0 || gap > 48 || Math.abs(a.r.left - b.r.left) > 2 || Math.abs(a.r.width - b.r.width) > 2)
        continue
      if (stack.some(c => c !== a && c !== b && c.r.top >= a.r.bottom - 1 && c.r.bottom <= b.r.top + 1)) continue
      if (Math.abs(a.r.height - b.r.height) > 1)
        say(`"${words(a.f)}" ${Math.round(a.r.height)}px over "${words(b.f)}" ${Math.round(b.r.height)}px`)
    }

  // ── Tags on one line ──
  const tags = [...document.querySelectorAll('span, p, div')].filter(el => {
    if (el.closest('svg, .recharts-wrapper, [data-calendar]') || !here(el) || !el.innerText?.trim()) return false
    const r = el.getBoundingClientRect()
    if (r.height > 32 || r.height < 12 || r.width > 160 || !drawn(el)) return false
    return parseFloat(css(el).borderTopLeftRadius) >= r.height / 2 - 1 && !/^\d+$/.test(el.innerText.trim())
  })
  for (const a of tags)
    for (const b of tags) {
      const x = a.getBoundingClientRect()
      const y = b.getBoundingClientRect()
      if (a === b || y.left < x.right || y.left - x.right > 40 || Math.abs(x.top + x.bottom - y.top - y.bottom) > 16)
        continue
      if (Math.abs(x.height - y.height) > 1)
        say(`tag "${words(a)}" ${Math.round(x.height)}px beside tag "${words(b)}" ${Math.round(y.height)}px`)
    }

  // ── Rows of the page's lists ──
  const rows = []
  for (const el of document.querySelectorAll('[data-row], .list-row, button, a, [role="button"]')) {
    if (!here(el) || el.closest('table, [data-calendar], [role="radiogroup"]') || el.querySelector('button, a'))
      continue
    const card = el.closest('.card, .card-solid, .sheet-list, .d-panel, .d-pop')
    if (!card || card === el) continue
    const r = el.getBoundingClientRect()
    const c = card.getBoundingClientRect()
    // One with a button of its own beside it is most of the row, not all of it.
    if (r.width < c.width * (el.closest('.row-press') ? 0.5 : 0.8) || r.height > 110 || r.height < 30) continue
    // Its lines of words, by where their glyphs land.
    const texts = []
    const walk = document.createTreeWalker(el, 4)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement
      if (!n.data.trim() || p.closest('svg, .sr-only, [aria-hidden="true"]') || !shown(p)) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      // One rect a line, so words that wrapped count as the lines they are.
      for (const b of range.getClientRects())
        if (b.height > 1) texts.push({ y: b.top + b.height / 2, x: b.left, size: parseFloat(css(p).fontSize) })
    }
    if (!texts.length) continue
    texts.sort((p, q) => p.y - q.y)
    const lines = [[texts[0]]]
    for (const t of texts.slice(1)) {
      if (t.y - lines.at(-1)[0].y > 9) lines.push([t])
      else lines.at(-1).push(t)
    }
    // Each end in the middle of the row, unless the words run on and it is read from the top.
    const cs = css(el)
    if (cs.alignItems !== 'flex-start' && lines.length < 4) {
      const mid = r.top + (parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / 2 + r.height / 2
      const ends = [texts.filter(t => t.x < r.left + r.width * 0.55), texts.filter(t => t.x >= r.left + r.width * 0.55)]
      for (const [i, end] of ends.entries()) {
        if (!end.length) continue
        const ys = end.map(t => t.y)
        const off = (Math.min(...ys) + Math.max(...ys)) / 2 - mid
        if (Math.abs(off) > 2.5)
          say(
            `"${words(el).slice(0, 22)}": its ${i ? 'figure is' : 'words are'} ${Math.abs(off).toFixed(0)}px ${off < 0 ? 'high' : 'low'}`,
          )
      }
    }
    const first = lines.map(l => l.reduce((m, t) => (t.x < m.x ? t : m)).size)
    const tile = [...el.children].find(k => {
      const b = k.getBoundingClientRect()
      return b.left - r.left < 32 && b.width >= 20 && b.width <= 60 && b.height >= 20
    })
    rows.push({
      name: words(el).slice(0, 22),
      h: Math.round(r.height * 2) / 2,
      lines: lines.length,
      type: first.join('/'),
      last: Math.max(...lines[0].map(t => t.x)) > r.left + r.width * 0.55 ? lines[0].at(-1).size : 0,
      tile: tile ? Math.round(tile.getBoundingClientRect().height) : 0,
      pad: `${css(el).paddingTop} ${css(el).paddingLeft}`,
      card,
    })
  }
  const byLines = {}
  for (const r of rows)
    (byLines[`${r.lines} line${r.lines > 1 ? 's' : ''}${r.tile ? ' and a tile' : ''}`] ??= []).push(r)
  for (const [kind, group] of Object.entries(byLines)) {
    const heights = [...new Set(group.map(r => Math.round(r.h)))]
    if (Math.max(...heights) - Math.min(...heights) > 1)
      say(
        `rows of ${kind} at ${heights.sort((p, q) => p - q).join(', ')}px: ${heights.map(h => `"${group.find(r => Math.round(r.h) === h).name}"`).join(', ')}`,
      )
  }
  ;(window.__rows ??= []).push(
    ...rows.map(r => ({ ...r, card: undefined, at: location.pathname + (open ? ' (opened)' : '') })),
  )
  return JSON.stringify(out)
}

await walkApp({
  name: 'heights',
  probe: findUneven,
  after: async s => {
    if (!process.env.ROWS) return
    const rows = await s.evaluate('window.__rows ?? []')
    const kinds = {}
    for (const r of rows) {
      const k = `${String(r.h).padEnd(5)} lines ${r.lines}  type ${r.type.padEnd(12)} figure ${String(r.last).padEnd(3)} tile ${String(r.tile).padEnd(3)} pad ${r.pad}`
      ;(kinds[k] ??= new Set()).add(r.at)
    }
    for (const [k, at] of Object.entries(kinds).sort((a, b) => b[1].size - a[1].size))
      console.log(`${String(at.size).padStart(3)}  ${k}  ${[...at].slice(0, 4).join(' ')}`)
  },
})
