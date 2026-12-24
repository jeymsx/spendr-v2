// Every screen with the realistic worst case (worst-data.mjs): nothing wider
// than its page, no table past its panel, nothing spilling out of its card, no
// words cut off without an ellipsis, no amount shortened, no words on top of
// each other. The same with nothing in the ledger, one of everything, and years
// of it (DATA=empty, one, many), which is where "1 accounts" and a page that
// never stops loading hide. The switches are walk.mjs's.
/* global document, getComputedStyle, NodeFilter */
import { walkApp } from './walk.mjs'

/* Runs in the page. What a person would point at, not every stray pixel: a
   box inside something that scrolls sideways is where it should be. */
function findBreaks() {
  const out = []
  const seen = new Set()
  const say = (kind, el, by) => {
    const text = (el.textContent || el.getAttribute('aria-label') || el.tagName)
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 48)
    const key = kind + text
    if (seen.has(key)) return
    seen.add(key)
    out.push(`${kind}: "${text}"${by ? ` by ${Math.round(by)}px` : ''}`)
  }
  const css = el => getComputedStyle(el)
  const vw = document.documentElement.clientWidth
  const shown = el => {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
    if (el.closest('[aria-hidden="true"], .sr-only, [inert]')) return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }
  const scrollsX = el => /auto|scroll/.test(css(el).overflowX)

  for (const el of [document.scrollingElement, ...document.querySelectorAll('.d-page, .web-pane, .web-scroll')]) {
    const over = el.scrollWidth - el.clientWidth
    if (over > 1 && css(el).overflowX !== 'hidden') out.push(`page scrolls sideways by ${over}px`)
  }

  const CARD = '.d-panel, .card, .card-solid, .sheet-panel, .d-drawer, .d-pop'
  for (const t of document.querySelectorAll('.d-table')) {
    const box = t.closest(CARD)
    if (!box || !shown(t)) continue
    const over = t.getBoundingClientRect().right - box.getBoundingClientRect().right
    // The column that shares what is left: named by its header, crushed if the
    // others took it all. Nothing is cut off then, there is just no name.
    const heads = [...t.querySelectorAll('thead th')]
    t.querySelectorAll('colgroup col').forEach((c, i) => {
      const w = heads[i]?.getBoundingClientRect().width ?? 0
      if (!c.style.width && w < 130) out.push(`column crushed: ${heads[i]?.textContent} is ${Math.round(w)}px`)
    })
    if (over > 1) out.push(`table past its panel: ${t.getAttribute('aria-label') ?? ''} by ${Math.round(over)}px`)
  }

  // The words themselves, by where their glyphs land.
  const words = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    if (!n.data.trim() || !el || /^(SCRIPT|STYLE|OPTION|TITLE)$/.test(el.tagName) || el.closest('svg') || !shown(el))
      continue
    const range = document.createRange()
    range.selectNodeContents(n)
    const r = range.getBoundingClientRect()
    if (r.width < 1) continue
    let seenBox = { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    let ellipsis = false
    let sideways = false
    let fixed = false
    // What floats over the page is not cut by the boxes it was written inside.
    for (let p = el; p && p !== document.body && !fixed; p = p.parentElement) {
      const c = css(p)
      fixed = c.position === 'fixed'
      if (scrollsX(p) && p.scrollWidth > p.clientWidth + 1) sideways = true
      if (c.overflowX === 'visible' && c.overflowY === 'visible') continue
      const b = p.getBoundingClientRect()
      const cut = Math.max(seenBox.right - b.right, b.left - seenBox.left)
      const soft = c.textOverflow === 'ellipsis' || c.webkitLineClamp !== 'none'
      if (cut > 1.5 && !sideways) {
        if (soft) ellipsis = true
        else if (!ellipsis) say('cut off', el, cut)
      }
      seenBox = {
        left: Math.max(seenBox.left, b.left),
        right: Math.min(seenBox.right, b.right),
        top: Math.max(seenBox.top, b.top),
        bottom: Math.min(seenBox.bottom, b.bottom),
      }
    }
    if (ellipsis && /^[-−+]?\s*[₱$]\s?[\d,.]+[KM]?$/.test(n.data.trim())) say('amount shortened', el)
    /* A figure is one word. A browser may end a line after its minus sign, and
       that is a separate piece of text, so the whole figure is looked at. */
    if (/^[-−+]?\s*[₱$]\s?[\d,.]+[KM]?$/.test(el.textContent.trim())) {
      const whole = document.createRange()
      whole.selectNodeContents(el)
      const tops = [...whole.getClientRects()].filter(b => b.width > 1).map(b => b.top)
      if (tops.length && Math.max(...tops) - Math.min(...tops) > 8) say('amount on two lines', el)
    }
    if (sideways) continue
    const card = el.closest(CARD)
    if (card) {
      const c = card.getBoundingClientRect()
      const over = Math.max(seenBox.right - c.right, c.left - seenBox.left)
      if (over > 1) say('outside its card', el, over)
    }
    if (seenBox.right > vw + 1 && seenBox.left < vw) say('off the screen', el, seenBox.right - vw)
    if (seenBox.right - seenBox.left > 2 && seenBox.bottom - seenBox.top > 2) words.push({ el, b: seenBox })
  }

  for (const el of document.querySelectorAll('button, a, input, select')) {
    const card = el.closest(CARD)
    if (!card || el === card || !shown(el)) continue
    let sideways = false
    for (let p = el.parentElement; p && p !== card; p = p.parentElement) if (scrollsX(p)) sideways = true
    if (sideways) continue
    const over = el.getBoundingClientRect().right - card.getBoundingClientRect().right
    if (over > 1.5) say('control outside its card', el, over)
  }

  // Words on words, in the same card or row only: a sheet is meant to cover a page.
  const rows = new Map()
  for (const w of words) {
    const home = w.el.closest('tr, li, button, a, .d-panel-head, .page-header') ?? w.el.closest(CARD)
    if (!home || css(w.el).position === 'absolute') continue
    if (!rows.has(home)) rows.set(home, [])
    rows.get(home).push(w)
  }
  for (const list of rows.values())
    for (let i = 0; i < list.length && i < 60; i++)
      for (let j = i + 1; j < list.length && j < 60; j++) {
        const a = list[i]
        const b = list[j]
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue
        const x = Math.min(a.b.right, b.b.right) - Math.max(a.b.left, b.b.left)
        const y = Math.min(a.b.bottom, b.b.bottom) - Math.max(a.b.top, b.b.top)
        if (x > 3 && y > 6) say(`on top of "${b.el.textContent.trim().slice(0, 24)}"`, a.el, x)
      }
  const read = document.body.innerText
  for (const bad of read.match(/\bNaN\b|\bundefined\b|\bnull\b|Invalid Date|\[object Object\]|\uFFFD/g) ?? [])
    out.push(`"${bad}" on the page`)
  // A figure as the machine keeps it: 0.30000000000000004.
  for (const raw of read.match(/\d\.\d{4,}/g) ?? []) out.push(`a raw figure: ${raw}`)
  // Half an emoji, which draws as a box.
  if (/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(read))
    out.push('half an emoji on the page')
  // "1 accounts", "2 day left".
  const FINE = /^(is|was|has|this|less|across|as|its|always|plus|minus|pass|gas|yes|us|vs|ms|gems|series)$/
  for (const m of read.matchAll(/(?<![\d.,₱$/:+−-] ?)\b1 ([a-z]{2,}s)\b/g))
    if (!FINE.test(m[1])) out.push(`"1 ${m[1]}"`)
  for (const m of read.matchAll(
    /(?<![\d.,₱$/:]) ?\b(0|[2-9]|\d{2,}) (day|month|week|year|account|transaction|entry|entries?|bill|note|row|goal|person|item|payment|statement|category|template|error)\b(?! )/g,
  ))
    if (m[2] !== 'entries') out.push(`"${m[1]} ${m[2]}"`)
  // One wide table breaks every row in it: three of a kind say enough.
  const counts = {}
  const few = out.filter(b => (counts[b.split(':')[0]] = (counts[b.split(':')[0]] ?? 0) + 1) <= 3)
  for (const [kind, n] of Object.entries(counts)) if (n > 3) few.push(`${kind}: ${n - 3} more`)
  return JSON.stringify(few)
}

await walkApp({ name: 'worst', probe: findBreaks })
