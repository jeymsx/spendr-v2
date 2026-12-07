import { f } from './geometry'
import { GLYPHS } from './glyphs'

import type { Layer } from './layers'
import type { GlassPalette } from './palette'

// ── Rendering ───────────────────────────────────────────────────────────────

function fill(tpl: string, pal: GlassPalette) {
  return tpl.replace(/\{(deep|deeper|mid|light|pale)\}/g, (_, k: keyof GlassPalette) => pal[k])
}

/**
 * The picture, as markup.
 *
 * A locked picture is the same glass in grey, and OPAQUE: each pane gets a
 * solid grey ground under its frost. It used to be the whole picture at 55%,
 * and whatever it sat on - the celebration's rays, a coloured wash - showed
 * straight through it and fought with the medallion. Grey says "not yet" on
 * its own.
 *
 * `size` is the width and height the SVG claims - 128 unless something
 * needs more. A canvas does: WebKit draws an SVG's filters right on a canvas
 * only at the SVG's own size (see loadGlass in features/recap/lib/canvasKit.ts).
 *
 * `p` is an id prefix, unique among pictures in one document.
 */
export function render(
  layers: Layer[],
  pal: GlassPalette,
  p: string,
  o: { shadow?: boolean; locked?: boolean; size?: number } = {},
) {
  const solids: number[] = []
  let body = ''
  layers.forEach((L, i) => {
    const t = L.t ? ` transform="${L.t}"` : ''
    const at = (dx = 0, dy = 0) => ` transform="translate(${dx} ${dy})${L.t ? ` ${L.t}` : ''}"`
    const style = ` style="--i:${i}"`
    if (L.kind === 'solid') {
      const [dx, dy] = L.depth ?? [2.4, 3.4]
      const grad = L.tone === 'soft' ? 'so' : L.tone === 'light' ? 'sl' : L.tone === 'mid' ? 'sm' : 's'
      body +=
        `<g class="gx-s"${style}><g id="${p}L${i}">` +
        (dx || dy ? `<path d="${L.d}"${at(dx, dy)} fill="url(#${p}sd)"/>` : '') +
        `<path d="${L.d}"${t} fill="url(#${p}${grad})"/>` +
        `<path d="${L.d}"${t} fill="none" stroke="url(#${p}hl)" stroke-width="1.4"/>` +
        '</g></g>'
      solids.push(i)
    } else if (L.kind === 'glass') {
      const [dx, dy] = L.depth ?? [2, 3]
      /* Locked panes are matte: less milk and no light crossing them. A
         bright frost and a moving shine are what make glass look alive. */
      const frost = (L.frost ?? 1) * (o.locked ? 0.55 : 1)
      const behind = solids.map(j => `<use href="#${p}L${j}" xlink:href="#${p}L${j}" filter="url(#${p}b)"/>`).join('')
      body +=
        `<g class="gx-g"${style}>` +
        `<clipPath id="${p}C${i}"><path d="${L.d}"${t}/></clipPath>` +
        (dx || dy ? `<path d="${L.d}"${at(dx, dy)} fill="${pal.light}" fill-opacity="${o.locked ? 1 : 0.7}"/>` : '') +
        `<g clip-path="url(#${p}C${i})">` +
        (o.locked ? `<rect width="128" height="128" fill="${pal.light}"/>` : '') +
        `<rect width="128" height="128" fill="${pal.pale}" fill-opacity="${f(0.3 * frost)}"/>` +
        behind +
        `<path d="${L.d}"${t} fill="url(#${p}f)" fill-opacity="${f(frost)}"/>` +
        (o.locked
          ? ''
          : `<rect class="gx-shine" x="-70" y="-20" width="26" height="170" fill="url(#${p}sp)" transform="rotate(24 64 64)"/>`) +
        '</g>' +
        `<path d="${L.d}"${t} fill="none" stroke="url(#${p}r)" stroke-width="1.7"/>` +
        '</g>'
    } else if (L.kind === 'glyph') {
      const s = L.s ?? 1
      const w = L.w ?? 2
      const ink = L.ink === 'white' ? '#fff' : L.ink === 'mid' ? pal.mid : pal.deep
      const mark = GLYPHS[L.g ?? ''] ?? L.g ?? ''
      const place = `${L.t ? `${L.t} ` : ''}translate(${f(L.x ?? 64)} ${f(L.y ?? 64)}) scale(${f(s)}) translate(-12 -12)`
      const lit = L.ink === 'white' ? pal.deeper : '#fff'
      body +=
        `<g class="gx-y"${style} fill="none" stroke-linecap="round" stroke-linejoin="round">` +
        /* An emboss: the same mark a hair lower and right in the opposite
           tone, so it reads pressed into the glass rather than printed on. */
        `<g transform="translate(${f(0.7)} ${f(0.9)}) ${place}" stroke="${lit}" stroke-opacity="${L.ink === 'white' ? '.35' : '.85'}" stroke-width="${f(w)}">${mark}</g>` +
        `<g transform="${place}" stroke="${ink}" stroke-width="${f(w)}">${mark}</g>` +
        '</g>'
    } else {
      body += `<g class="gx-p"${style}>${fill(L.svg ?? '', pal)}</g>`
    }
  })

  const defs =
    `<defs>` +
    `<linearGradient id="${p}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal.mid}"/><stop offset="1" stop-color="${pal.deep}"/></linearGradient>` +
    `<linearGradient id="${p}sm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal.light}"/><stop offset="1" stop-color="${pal.mid}"/></linearGradient>` +
    `<linearGradient id="${p}so" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal.mid}"/><stop offset="1" stop-color="${pal.mid}"/></linearGradient>` +
    `<linearGradient id="${p}sl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${pal.light}"/></linearGradient>` +
    `<linearGradient id="${p}sd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal.deep}"/><stop offset="1" stop-color="${pal.deeper}"/></linearGradient>` +
    `<linearGradient id="${p}hl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="${p}f" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".82"/><stop offset=".55" stop-color="${pal.pale}" stop-opacity=".46"/><stop offset="1" stop-color="${pal.light}" stop-opacity=".34"/></linearGradient>` +
    `<linearGradient id="${p}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity=".8"/></linearGradient>` +
    `<linearGradient id="${p}sp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<filter id="${p}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>` +
    `<filter id="${p}sh" x="-30%" y="-30%" width="160%" height="170%" color-interpolation-filters="sRGB">` +
    '<feGaussianBlur in="SourceAlpha" stdDeviation="5"/><feOffset dy="6" result="o"/>' +
    `<feFlood flood-color="${pal.deeper}" flood-opacity=".28"/><feComposite in2="o" operator="in"/>` +
    '<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    '</defs>'

  const px = Math.round(o.size ?? 128)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 128 128" width="${px}" height="${px}">` +
    defs +
    `<g class="gx"${o.shadow === false ? '' : ` filter="url(#${p}sh)"`}>${body}</g>` +
    '</svg>'
  )
}
