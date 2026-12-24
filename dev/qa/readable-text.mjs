// Every word on every screen can be read on what is behind it. A card that
// turns white in the light keeps its words white until someone changes them
// too, and nothing else here notices: the page is whole, it only looks empty.
// So this measures the picture: the colour the words are set in against the
// colour painted round them.
//
//   LEAST=3         the contrast below which it fails (2.2 unless given)
//   THEME, STYLE, ACCENT, W, ONLY, PART, DATA, DS as in walk.mjs
/* global document, getComputedStyle, NodeFilter, OffscreenCanvas, createImageBitmap */
import { walkApp } from './walk.mjs'

const LEAST = Number(process.env.LEAST || 2.2)

/* Runs in the page, with a picture of it. */
async function findPale(png, least) {
  const shot = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
  const canvas = new OffscreenCanvas(shot.width, shot.height)
  const ink = canvas.getContext('2d', { willReadFrequently: true })
  ink.drawImage(shot, 0, 0)
  const dot = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
  const rgba = colour => {
    dot.clearRect(0, 0, 1, 1)
    dot.fillStyle = colour
    dot.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const light = ([r, g, b]) => {
    const f = v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const contrast = (a, b) => {
    const [x, y] = [light(a), light(b)].sort((m, n) => n - m)
    return (x + 0.05) / (y + 0.05)
  }
  const out = []
  const seen = new Set()
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    if (!n.data.trim() || !el || /^(SCRIPT|STYLE|OPTION|TITLE)$/.test(el.tagName) || el.closest('svg')) continue
    // Off on purpose, or not for reading.
    if (el.closest('[aria-hidden="true"], .sr-only, [inert], :disabled, [aria-disabled="true"]')) continue
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const range = document.createRange()
    range.selectNodeContents(n)
    const r = range.getClientRects()[0]
    if (!r || r.width < 3 || r.height < 3) continue
    const [x, y] = [Math.max(0, r.left - 2), Math.max(0, r.top - 1)].map(Math.round)
    const w = Math.min(shot.width - x, Math.round(r.width) + 4)
    const h = Math.min(shot.height - y, Math.round(r.height) + 2)
    if (w < 4 || h < 4) continue
    // Under something else, or scrolled out of its own box.
    const over = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    if (!over || !(over === el || el.contains(over) || over.contains(el))) continue
    let dim = 1
    for (let up = el; up; up = up.parentElement) dim *= Number(getComputedStyle(up).opacity)
    // What is painted round the words: the edge of their box, not the middle. On
    // a gradient no one shade fills the box, and the letters would win the count.
    const px = ink.getImageData(x, y, w, h).data
    const many = new Map()
    for (let i = 0; i < px.length; i += 4) {
      const [col, row] = [(i / 4) % w, Math.floor(i / 4 / w)]
      if (col > 1 && col < w - 2 && row > 0 && row < h - 1) continue
      const key = ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3)
      const at = many.get(key)
      if (at) at.n++
      else many.set(key, { n: 1, c: [px[i], px[i + 1], px[i + 2]] })
    }
    const back = [...many.values()].sort((a, b) => b.n - a.n)[0].c
    const css = getComputedStyle(el)
    const [cr, cg, cb, ca] = rgba(css.webkitTextFillColor || css.color)
    if (ca === 0) continue // drawn by its background, a gradient through the letters
    const a = ca * dim
    const set = [cr, cg, cb].map((v, i) => v * a + back[i] * (1 - a))
    const ratio = contrast(set, back)
    if (ratio >= least) continue
    const text = n.data.trim().replace(/\s+/g, ' ').slice(0, 32)
    const key = css.color + back.map(v => v >> 4) + el.className
    if (seen.has(key)) continue
    seen.add(key)
    const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
    out.push(`"${text}" ${hex(set)} on ${hex(back)} is ${ratio.toFixed(1)}:1`)
  }
  return JSON.stringify(out)
}

await walkApp({
  name: 'readable-text',
  // Tall enough to hold a page, so its foot is in the picture too.
  height: 2600,
  look: async s => {
    const read = async () => {
      const { data } = await s.send('Page.captureScreenshot', { format: 'png' })
      return JSON.parse(await s.evaluate(`(${findPale.toString()})(${JSON.stringify(data)}, ${LEAST})`))
    }
    if (!(await read()).length) return []
    // Again, once a picture behind the words has loaded and anything sliding in has landed.
    await s.sleep(900)
    return read()
  },
})
