// The computer Home's net worth card against the cards on its right, from the
// narrowest window to a wide one: its body ends where they end, only the tab
// hangs below that line, and nothing in it is cut. A card under 480px has no
// room for four figures: it shows two, and the switch beside its title shows
// the other two. Folding them away moves nothing else on the page.
//
// Why: at 1211px the card stopped short of the cards beside it and cut its own
// last two figures in half.
import { APP, session } from './harness.mjs'
import { SEED_IDB } from './seed.mjs'

const TAB_H = 22
const WIDTHS = [1024, 1100, 1211, 1280, 1359, 1360, 1440, 1680]

const s = await session()
const size = w =>
  s.send('Emulation.setDeviceMetricsOverride', { width: w, height: 908, deviceScaleFactor: 1, mobile: false })

const look = () =>
  s.evaluate(`(() => {
    const card = document.querySelector('.d-home-wallet .wallet-card')
    const box = card.getBoundingClientRect()
    const beside = card.closest('.d-home-wallet').nextElementSibling.getBoundingClientRect()
    // The drawn edge is the clip's, not the box's: the lowest y in its path is the tab's foot.
    const ys = [...getComputedStyle(card).clipPath.matchAll(/V ?([\\d.]+)/g)].map(m => +m[1])
    const foot = Math.max(...[...getComputedStyle(card).clipPath.matchAll(/[\\d.]+ ([\\d.]+)(?= ?[HVA])/g)].map(m => +m[1]), ...ys)
    const shown = [...card.querySelectorAll('.wallet-pocket .d-num')].filter(e => e.checkVisibility())
    return {
      wide: box.width,
      below: document.querySelector('.d-home-wallet').parentElement.nextElementSibling.getBoundingClientRect().top + scrollY,
      body: box.top + foot - ${TAB_H},
      beside: beside.bottom,
      lowest: Math.max(...shown.map(e => e.getBoundingClientRect().bottom)),
      piles: shown.map(e => e.previousElementSibling.textContent),
      cut: shown.some(e => e.scrollWidth > e.clientWidth + 1),
      flip: !!card.querySelector('[aria-label^="Showing"]')?.checkVisibility(),
    }
  })()`)

const fits = (w, r) => {
  const by = Math.abs(r.body - r.beside)
  s.check(`${w}px: the card ends level with the cards beside it`, by <= 1, `${by.toFixed(1)}px apart`)
  s.check(
    `${w}px: its figures sit inside it`,
    r.lowest <= r.body - 12 && !r.cut,
    `${(r.body - r.lowest).toFixed(1)}px to spare`,
  )
}

try {
  await size(WIDTHS[0])
  await s.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await s.goto(APP + '/?view=desktop')
  await s.evaluate(SEED_IDB)
  await s.goto(APP + '/')
  await s.until(`document.querySelector('.d-home-wallet .wallet-pocket .d-num')?.textContent.includes('₱')`, 20000)
  // Resized in place, as someone dragging the window's edge does.
  for (const w of WIDTHS) {
    await size(w)
    await s.sleep(700)
    const r = await look()
    fits(w, r)
    const four = r.wide >= 480
    s.check(
      `${w}px: shows ${four ? 'all four' : 'two, and the switch'}`,
      r.piles.length === (four ? 4 : 2) && r.flip === !four,
      `${Math.round(r.wide)}px wide: ${r.piles.join(', ')}`,
    )
    if (process.env.SHOTS) await s.shot(`home-wallet-${w}.png`)
    const fold = `document.querySelector('.d-home-wallet .wallet-tab').click()`
    await s.evaluate(fold)
    await s.sleep(450)
    const shut = await look()
    await s.evaluate(fold)
    await s.sleep(450)
    s.check(
      `${w}px: hiding them moves nothing below`,
      Math.abs(shut.below - r.below) < 0.1,
      `${(shut.below - r.below).toFixed(1)}px`,
    )
  }

  await size(1211)
  await s.sleep(500)
  const before = await look()
  await s.evaluate(`document.querySelector('.d-home-wallet [aria-label^="Showing"]')?.click()`)
  await s.sleep(500)
  const after = await look()
  s.check(
    'the switch shows the other two',
    before.piles.join() === 'Spending,Savings' && after.piles.join() === 'Investments,You owe',
    after.piles.join(', '),
  )
  s.check('and nothing moves', Math.abs(before.body - after.body) < 0.5)
  if (process.env.SHOTS) await s.shot('home-wallet-flipped.png')
  await s.goto(APP + '/')
  await s.until(`document.querySelector('.d-home-wallet .wallet-pocket .d-num')?.textContent.includes('₱')`, 20000)
  await s.sleep(500)
  s.check('it is remembered', (await look()).piles.join() === 'Investments,You owe')
  await s.evaluate(`document.querySelector('.d-home-wallet .wallet-tab').click()`)
  await s.sleep(600)
  const shut = await look()
  s.check(
    'folded away, it still ends level',
    Math.abs(shut.body - shut.beside) <= 1,
    `${(shut.body - shut.beside).toFixed(1)}px`,
  )
  s.check('and there is nothing left to switch', !shut.flip)
} finally {
  await s.close()
}
