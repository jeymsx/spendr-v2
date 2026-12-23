// The balance, net worth and forecast charts glide from one range to the next:
// the same drawing changes shape, it is never thrown away and drawn again from
// an empty box. With Reduce motion on it goes straight to the new range.
//
//   W=1440 node dev/qa/chart-ranges.mjs     the computer
import { session, APP } from './harness.mjs'

const WIDTH = Number(process.env.W ?? 393)
const web = WIDTH >= 1024
const s = await session()
await s.send('Emulation.setDeviceMetricsOverride', {
  width: WIDTH,
  height: web ? 900 : 852,
  deviceScaleFactor: 1,
  mobile: !web,
})

/** Press a range and watch every frame until it settles. */
const change = label =>
  s.evaluate(`(async () => {
    const wrap = [...document.querySelectorAll('.recharts-wrapper')].find(w => w.querySelector('.recharts-line-curve, .recharts-area-curve'))
    const curve = () => wrap.querySelector('.recharts-area-curve, .recharts-line-curve')
    const before = curve()?.getAttribute('d')
    const buttons = [...document.querySelectorAll('button[aria-pressed], [role="tab"], [role="radio"]')]
    const button = buttons.find(b => b.textContent.trim() === ${JSON.stringify(label)})
    if (!button || !before) return { missing: true, labels: buttons.map(b => b.textContent.trim()) }
    button.click()
    const shapes = new Set()
    let least = 1, wiped = false
    const end = performance.now() + 1400
    while (performance.now() < end) {
      await new Promise(r => requestAnimationFrame(r))
      const c = curve()
      if (!c) { least = 0; continue }
      shapes.add(c.getAttribute('d'))
      // How much of the line is inked: a redraw starts its dash at nothing.
      // Short dashes are the line's own pattern.
      const dash = parseFloat(getComputedStyle(c).strokeDasharray)
      if (c.matches('.recharts-line-curve') && (dash === 0 || dash > 20)) least = Math.min(least, dash / c.getTotalLength())
      if (wrap.querySelector('clipPath[id^="animationClipPath"]')) wiped = true
    }
    shapes.delete(before)
    return { kept: wrap.isConnected, moved: curve()?.getAttribute('d') !== before, shapes: shapes.size, least: Math.round(least * 100) / 100, wiped }
  })()`)

const PAGES = web
  ? [
      ['net worth', '/insights/net-worth'],
      ['forecast', '/insights/forecast'],
    ]
  : [
      ['net worth', '/insights/net-worth'],
      ['forecast', '/insights/forecast'],
      ['account', null],
    ]

try {
  await s.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await s.until(`document.getElementById('status').textContent.startsWith('Sample data loaded')`, 90000)
  // The account with the most in it, so its line moves in every range.
  const account = await s.evaluate(`new Promise(res => { const r = indexedDB.open('SpendrDB'); r.onsuccess = () => {
    const db = r.result, t = db.transaction(['accounts', 'transactions']), n = {}
    t.objectStore('transactions').getAll().onsuccess = e => { for (const x of e.target.result) n[x.account] = (n[x.account] ?? 0) + 1 }
    t.objectStore('accounts').getAll().onsuccess = e => { const all = e.target.result; t.oncomplete = () => { db.close(); res(all.sort((a, b) => (n[b.name] ?? 0) - (n[a.name] ?? 0))[0].id) } }
  } })`)
  const halves = process.env.STILL ? [process.env.STILL === '1'] : [false, true]
  for (const still of halves) {
    await s.evaluate(
      `localStorage.setItem('spendr-view-mode', '${web ? 'web' : 'phone'}'); localStorage.setItem('spendr-reduce-motion', '${still ? 1 : 0}')`,
    )
    for (const [name, path] of PAGES) {
      await s.goto(APP + (path ?? `/accounts/${account}`), 2500)
      await s.until(
        `document.querySelector('.recharts-line-curve, .recharts-area-curve') && !document.querySelector('.skeleton')`,
        20000,
      )
      await s.sleep(1500)
      const labels = await s.evaluate(
        `[...document.querySelectorAll('button[aria-pressed], [role="tab"], [role="radio"]')].filter(b => /^\\d+ ?(D|W|M|Y|days?|months?|year)$|^All$/i.test(b.textContent.trim())).map(b => [b.textContent.trim(), b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-checked') === 'true'])`,
      )
      const to = labels.filter(l => !l[1]).at(-1)?.[0]
      const out = await change(to)
      const at = `${name}${still ? ', reduced motion' : ''}`
      s.check(
        `${at}: changing the range keeps the same drawing`,
        out.kept && out.moved && !out.wiped && out.least > 0.9,
        JSON.stringify({ to, labels, ...out }),
      )
      s.check(
        `${at}: ${still ? 'goes straight there' : 'glides there'}`,
        still ? out.shapes <= 2 : out.shapes >= 6,
        String(out.shapes),
      )
      if (!still) await s.shot(`chart-ranges-${name.replace(' ', '-')}-${WIDTH}.png`)
    }
  }
} catch (e) {
  console.log('SCRIPT ERROR', e.message)
} finally {
  await s.close()
}
