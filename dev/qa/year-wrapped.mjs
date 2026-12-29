// The yearly Wrapped: every slide draws on a phone and a computer, light and dark, nothing wider than the
// screen, it ends on cards to share, the first-time hint shows once, a counting number holds the clock, the
// plan is only shown while the year is going and can be taken from January 1, and a monthly Wrapped of the
// plan's year ends on how it is going.
//
// The sample ledger (dev/seed-sample-data.html) is this year's, so the story is opened as the year so far
// (?preview, for the days before it opens to everyone). The plan is then for next year, so the monthly check is read
// with the plan's year set to this year by hand.
import { session, APP } from './harness.mjs'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const API = process.env.STANDIN ?? 'http://localhost:54321'
const YEAR = new Date().getFullYear()

const S = await session()
const all = []
const check = (name, ok, detail = '') => {
  S.check(name, ok, detail)
  all.push(ok)
}
const setUp = (mode, theme) =>
  S.evaluate(`localStorage.setItem('spendr-view-mode', '${mode}'); localStorage.setItem('spendr-theme', '${theme}')`)
const text = () => S.evaluate(`document.body.innerText`)
const overflow = () => S.evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
const key = k =>
  S.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true }))`)
const press = words =>
  S.evaluate(
    `[...document.querySelectorAll('button')].filter(b => b.textContent.trim() === ${JSON.stringify(words)}).at(-1)?.click()`,
  )
const slideName = () =>
  S.evaluate(`document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? ''`)

try {
  await fetch(`${API}/__reset`).catch(() => {})
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status').textContent.startsWith('Sample data loaded')`, 90000)

  for (const [mode, width] of [
    ['phone', 393],
    ['desktop', 1440],
  ]) {
    await S.send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: mode === 'phone',
    })
    for (const theme of ['dark', 'light']) {
      await setUp(mode, theme)
      await S.goto(APP + `/wrapped/${YEAR}?preview`, 2500)
      const opened = await S.until(
        `/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`,
        30000,
      )
      check(`${mode} ${theme}: the year opens as a story`, !!opened)
      check(`${mode} ${theme}: it says it is the year so far`, /So far/.test(await text()))
      await key(' ')
      const total = Number((await slideName()).match(/of (\d+)/)?.[1] ?? 0)
      check(`${mode} ${theme}: it has a slide for each part of the year`, total >= 8, String(total))
      for (let i = 1; i <= total; i++) {
        await sleep(500)
        const name = (await slideName()).replace(/^Slide \d+ of \d+: /, '').replace(/, paused$/, '')
        check(`${mode} ${theme} slide ${i} (${name}): nothing wider than the screen`, (await overflow()) <= 0)
        if (theme === 'dark' || i === 1) await S.shot(`yw-${mode}-${theme}-${String(i).padStart(2, '0')}.png`)
        if (i < total) await key('ArrowRight')
      }
      check(
        `${mode} ${theme}: the last slide is the cards to share, with Done`,
        /Done/.test(await text()) && /Share your year/.test(await text()),
      )
      const drawn = await S.until(
        `document.querySelectorAll('[data-current-slide] [aria-current], [data-current-slide] button img').length >= 2`,
        20000,
      )
      check(`${mode} ${theme}: the cards are drawn`, !!drawn)
      if (mode === 'desktop') {
        check(
          'desktop: next and back sit beside the story',
          await S.evaluate(`!!document.querySelector('button[aria-label="Next slide"][tabindex="-1"]')?.offsetWidth`),
        )
      }
    }
  }

  // ── Openers, the count, the reveal, the hint ──
  await S.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 1, mobile: true })
  await setUp('phone', 'dark')
  await S.evaluate(`localStorage.removeItem('spendr-year-wrapped-hint')`)
  await S.goto(APP + `/wrapped/${YEAR}?preview`, 2500)
  await S.until(
    `/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`,
    30000,
  )
  check(
    'the first-time hint shows on the first slide',
    !!(await S.until(`/Tap to go on/.test(document.body.innerText)`, 6000)),
  )
  await key('ArrowRight')
  await sleep(600)
  check('a chapter opens with its own line', /follow the money/.test(await text()))
  await key('ArrowLeft')
  await sleep(600)
  check('the hint is gone once you have moved on', !/Tap to go on/.test(await text()))
  {
    // The story is playing here; on the spent slide its count holds the clock until it ends.
    const goTo = async re => {
      const total = Number((await slideName()).match(/of (\d+)/)?.[1] ?? 0)
      for (let i = 1; i <= total && !re.test(await slideName()); i++) {
        await key('ArrowRight')
        await sleep(150)
      }
    }
    await goTo(/What you spent/)
    const bar = () =>
      S.evaluate(
        `(() => { const bars = [...document.querySelectorAll('[role=dialog] header .flex-1 > span')]; const i = Number((document.querySelector('[role=dialog][aria-modal] [aria-live=polite]').textContent.match(/Slide (\\d+)/) || [])[1]) - 1; return bars[i]?.style.transform ?? '' })()`,
      )
    const scale = async () => Math.abs(Number((await bar()).match(/scaleX\(([-\d.e]+)\)/)?.[1] ?? 1))
    await sleep(1200)
    check('a counting number holds the clock while it counts', (await scale()) < 0.01, await bar())
    await sleep(2500)
    check('the clock runs once the count is done', (await scale()) > 0.01, await bar())
    await key(' ')
    await goTo(/money personality/)
    await sleep(2600)
    check(
      'the personality shows its glass art and name, no card',
      /A close second|The /.test(await text()) &&
        !(await S.evaluate(
          `!!document.querySelector('[data-current-slide] button[aria-label="Turn over your card"]')`,
        )),
    )
    await S.shot('yw-personality.png')
  }

  // ── The plan ──
  await S.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 1, mobile: true })
  await setUp('phone', 'dark')
  await S.goto(APP + `/wrapped/${YEAR}?preview`, 2500)
  await S.until(
    `/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`,
    30000,
  )
  await key(' ')
  const total = Number((await slideName()).match(/of (\d+)/)?.[1] ?? 0)
  for (let i = 1; i < total - 2; i++) {
    await key('ArrowRight')
    await sleep(150)
  }
  await sleep(600)
  const onPlan = /Your game plan for/.test(await text())
  check('the game plan comes before the closing line and the cards', onPlan)
  if (onPlan) {
    // The plan plays in steps (the year, each move) before its list and button.
    check(
      'the plan shows its first move on its own',
      !!(await S.until(`/Move 1 of/.test(document.body.innerText)`, 6000)),
    )
    check(
      'then the whole plan with its button',
      !!(await S.until(
        `[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'See your plan')`,
        15000,
      )),
    )
    await S.shot('yw-plan.png')
    await press('See your plan')
    await sleep(900)
    check('it opens the sheet, which says when it can be used', /Come back on January 1/.test(await text()))
    check(
      'with nothing to switch or take yet',
      await S.evaluate(
        `!document.querySelector('[role=dialog] [role=switch]') && ![...document.querySelectorAll('[role=dialog] button')].some(b => /^Use /.test(b.textContent.trim()))`,
      ),
    )
    await S.shot('yw-plan-sheet.png')
    const kept = () =>
      S.evaluate(
        `new Promise(r => { const q = indexedDB.open('SpendrDB'); q.onsuccess = () => { const t = q.result.transaction('meta').objectStore('meta').get('yearPlan'); t.onsuccess = () => r(t.result?.value ?? null) } })`,
      )
    check('no plan is kept', (await kept()) === null)

    // January 2: the year is over, and the plan can be taken.
    const clock = await S.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => { const R = Date, off = new R(${YEAR + 1}, 0, 2, 10).getTime() - R.now();
        class D extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off) } static now() { return R.now() + off } }
        window.Date = D })()`,
    })
    await S.goto(APP + `/wrapped/${YEAR}`, 2500)
    await S.until(
      `/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`,
      30000,
    )
    await key(' ')
    check('in January it is the whole year', !/So far/.test(await text()))
    const slides = Number((await slideName()).match(/of (\d+)/)?.[1] ?? 0)
    for (let i = 1; i < slides && !/game plan/.test(await slideName()); i++) {
      await key('ArrowRight')
      await sleep(150)
    }
    await S.until(`[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Use this plan')`, 20000)
    await press('Use this plan')
    await sleep(900)
    check('in January the sheet asks', /Use this plan\?/.test(await text()))
    await S.evaluate(
      `[...document.querySelectorAll('[role=dialog] button')].find(b => /^Use \\d move/.test(b.textContent.trim()))?.click()`,
    )
    await sleep(1500)
    const plan = await kept()
    check('and the plan is kept, for next year', plan?.year === YEAR + 1, JSON.stringify(plan ?? {}).slice(0, 200))
    await S.send('Page.removeScriptToEvaluateOnNewDocument', {
      identifier: clock.identifier ?? clock.result?.identifier,
    })

    // A monthly Wrapped of the plan's year ends on it: keep a plan for this year by hand to read last month's.
    await S.evaluate(
      `new Promise(r => { const q = indexedDB.open('SpendrDB'); q.onsuccess = () => { const s = q.result.transaction('meta', 'readwrite').objectStore('meta'); s.put({ key: 'yearPlan', value: { year: ${YEAR}, acceptedAt: new Date().toISOString(), moves: [{ kind: 'repeats', title: 'Look again at 3 repeat charges', why: '', worth: 1, worthLabel: '', art: 'repeat', on: true }] }, updatedAt: new Date().toISOString() }).onsuccess = () => r(true) } })`,
    )
    await S.goto(APP + '/recap', 3000)
    await S.until(
      `/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`,
      30000,
    )
    await key(' ')
    const n = Number((await slideName()).match(/of (\d+)/)?.[1] ?? 0)
    for (let i = 1; i < n - 1; i++) {
      await key('ArrowRight')
      await sleep(150)
    }
    await sleep(700)
    check(
      'the monthly Wrapped ends on the plan, before its summary',
      new RegExp(`Your ${YEAR} plan`).test(await text()),
      await slideName(),
    )
    await S.shot('yw-monthly-plan-check.png')
  }

  const errs = S.consoleLog.filter(
    l => ['error', 'exception'].includes(l.type) && !/favicon|Failed to load resource|ERR_|net::/.test(l.text),
  )
  check('nothing logged as an error', errs.length === 0, JSON.stringify(errs.slice(0, 3)).slice(0, 500))
} catch (e) {
  console.log('SCRIPT ERROR', e.message)
  await S.shot('yw-error.png').catch(() => {})
} finally {
  console.log(`\n${all.filter(Boolean).length}/${all.length} passed`)
  await S.close()
}
