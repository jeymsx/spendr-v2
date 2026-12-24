// A page opens whole. Each one is left and come back to, and watched frame by
// frame: it may not draw itself grey, or short, and then again with what is in
// it. The browser's own layout-shift score never sees that, because the grey
// lines and the rows that replace them are different elements.
//
//   W=393  THEME=dark  DATA=worst|one|sample  ONLY=/a,/b  PART=2/3   as in walk.mjs
//   APP=<url>   another server: a build, to compare with (serve.mjs)
/* global document, location, history, dispatchEvent, PopStateEvent, requestAnimationFrame */
import { walkApp } from './walk.mjs'

/* Runs in the page: goes there, and writes down each frame that differs. */
async function watchOpening(path) {
  const go = to => {
    history.pushState({}, '', to)
    dispatchEvent(new PopStateEvent('popstate'))
  }
  const wait = ms => new Promise(done => setTimeout(done, ms))
  go(path === '/help' ? '/settings' : '/help')
  await wait(400)
  const read = () =>
    (document.querySelector('main, .d-page, .web-pane') ?? document.body).innerText.replace(/\s+/g, ' ').trim()
  const old = read()
  const frames = []
  const start = performance.now()
  go(path)
  while (performance.now() - start < 900) {
    await new Promise(requestAnimationFrame)
    const root = document.querySelector('main, .d-page, .web-pane') ?? document.body
    const scroller = root.closest('.d-page') ?? document.scrollingElement
    const words = read()
    // Still the page being left.
    if (words === old) continue
    if (location.pathname + location.search !== path && !decodeURI(location.pathname).startsWith(decodeURI(path)))
      return { gone: location.pathname }
    const now = {
      t: Math.round(performance.now() - start),
      grey: root.querySelectorAll('.skeleton, .d-skel').length,
      tall: Math.round(Math.max(scroller.scrollHeight, root.scrollHeight)),
      words: words.length,
      where: root
        .querySelector('.skeleton, .d-skel')
        ?.closest('section, .d-panel, li, [class*="card"]')
        ?.innerText.slice(0, 40),
    }
    const last = frames.at(-1)
    if (!last || ['grey', 'tall', 'words'].some(k => last[k] !== now[k])) frames.push(now)
  }
  return { frames }
}

await walkApp({
  name: 'first-draw',
  look: async (s, p) => {
    if (p.startsWith('/design-system')) return []
    const { frames, gone } = await s.evaluate(`(${watchOpening.toString()})(${JSON.stringify(p)})`)
    if (gone) return []
    const wrong = []
    const grey = frames.filter(f => f.grey)
    if (grey.length)
      wrong.push(
        `grey lines for ${(frames[frames.indexOf(grey.at(-1)) + 1]?.t ?? 900) - grey[0].t}ms${grey[0].where ? `, in "${grey[0].where.replace(/\s+/g, ' ')}"` : ''}`,
      )
    // From the first frame with the page's own words in it. A page rises a few pixels as it comes in; more is it growing.
    const drawn = frames.filter(f => f.words > 20)
    const moved = drawn.filter((f, i) => i && Math.abs(f.tall - drawn[i - 1].tall) > 8)
    if (moved.length)
      wrong.push(
        `${drawn[0].tall}px tall at ${drawn[0].t}ms, then ${moved.map(f => `${f.tall} at ${f.t}ms`).join(', ')}`,
      )
    return wrong
  },
})
