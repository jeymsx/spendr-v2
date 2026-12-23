// Text that wraps onto a last line of one word, across the app's wordier pages at phone width: counted with
// the app's own wrapping, and again with it switched off, so the difference is what the rule is worth.
// It lists what is left; a line of three words in a narrow box can have nowhere else to break.
import { session, sleep, APP } from './harness.mjs'

const W = Number(process.env.W || 393)
const ROUTES = (
  process.env.ROUTES ||
  '/ /settings /settings/preferences /settings/backup /settings/sync /settings/app-lock /settings/changelog /help/year-wrapped /help/cloud-sync /goals /debts /recurring /wishlist /achievements'
).split(' ')
const COUNT = `(() => {
  const out = []
  for (const el of document.querySelectorAll('#root p, #root li, #root span, #root h1, #root h2, #root h3, #root div')) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue
    if (getComputedStyle(el).display === 'inline' || el.closest('[aria-hidden=true]') || !el.offsetWidth) continue
    const words = []
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      const n = walk.currentNode
      for (const m of n.textContent.matchAll(/\\S+/g)) {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length)
        const b = r.getClientRects()[0]; if (b) words.push({ t: m[0], y: b.top, h: b.height })
      }
    }
    if (words.length < 5) continue
    const last = words.at(-1)
    const lines = words.filter(w => Math.abs(w.y - last.y) < last.h / 2).length
    if (lines === 1 && words.at(-2).y < last.y - last.h / 2) out.push(el.innerText.replace(/\\s+/g, ' ').slice(-60))
  }
  return JSON.stringify(out)
})()`

const S = await session()
let before = 0
let after = 0
await S.send('Emulation.setDeviceMetricsOverride', { width: W, height: 852, deviceScaleFactor: 1, mobile: true })
await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
await S.evaluate(`localStorage.setItem('spendr-view-mode','phone')`)
for (const r of ROUTES) {
  await S.goto(APP + r, 900)
  await sleep(300)
  const left = JSON.parse(await S.evaluate(COUNT))
  await S.evaluate(
    `document.head.append(Object.assign(document.createElement('style'), { textContent: '* { text-wrap-style: auto !important }' }))`,
  )
  const was = JSON.parse(await S.evaluate(COUNT)).length
  before += was
  after += left.length
  console.log(r, `${was} -> ${left.length}`, left.length ? left : '')
}
console.log(`${before} without the rule, ${after} with it`)
S.check('no text ends on a line of one word', after === 0, `${before} without the rule, ${after} with it`)
await S.close()
process.exit(after ? 1 : 0)
