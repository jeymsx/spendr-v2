// The yearly Wrapped: every slide draws on a phone and a computer, light and dark, nothing wider than the
// screen, the plan can be taken and is kept, and a monthly Wrapped of the plan's year ends on how it is going.
//
// The sample ledger (dev/seed-sample-data.html) is this year's, so the story is opened as a preview of the
// year so far (?preview, dev servers only). The plan is then for next year, so the monthly check is read
// with the plan's year set to this year by hand.
import { session, APP } from './harness.mjs'
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const API = process.env.STANDIN ?? 'http://localhost:54321'
const YEAR = new Date().getFullYear()

const S = await session()
const all = []
const check = (name, ok, detail = '') => { S.check(name, ok, detail); all.push(ok) }
const setUp = (mode, theme) => S.evaluate(`localStorage.setItem('spendr-view-mode', '${mode}'); localStorage.setItem('spendr-theme', '${theme}')`)
const text = () => S.evaluate(`document.body.innerText`)
const overflow = () => S.evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
const key = (k) => S.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true }))`)
const slideName = () => S.evaluate(`document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? ''`)

try {
  await fetch(`${API}/__reset`).catch(() => {})
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status').textContent.startsWith('Sample data loaded')`, 90000)

  for (const [mode, width] of [['phone', 393], ['desktop', 1440]]) {
    await S.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: mode === 'phone' })
    for (const theme of ['dark', 'light']) {
      await setUp(mode, theme)
      await S.goto(APP + `/wrapped/${YEAR}?preview`, 2500)
      const opened = await S.until(`/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`, 30000)
      check(`${mode} ${theme}: the year opens as a story`, !!opened)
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
      check(`${mode} ${theme}: the last slide is the summary, with Done`, /Done/.test(await text()) && /Days logged/.test(await text()))
    }
  }

  // ── The plan ──
  await S.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 1, mobile: true })
  await setUp('phone', 'dark')
  await S.goto(APP + `/wrapped/${YEAR}?preview`, 2500)
  await S.until(`/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`, 30000)
  await key(' ')
  const total = Number((await slideName()).match(/of (\d+)/)?.[1] ?? 0)
  for (let i = 1; i < total - 1; i++) { await key('ArrowRight'); await sleep(150) }
  await sleep(600)
  const onPlan = /Your game plan for/.test(await text())
  check('the slide before the summary is the game plan', onPlan)
  if (onPlan) {
    await S.evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Use this plan').click()`)
    await sleep(900)
    check('Use this plan opens the sheet, and the story holds still', /Use this plan\?/.test(await text()))
    await S.shot('yw-plan-sheet.png')
    await S.evaluate(`[...document.querySelectorAll('[role=dialog] button')].find(b => /^Use \\d move/.test(b.textContent.trim())).click()`)
    await sleep(1500)
    const plan = await S.evaluate(`new Promise(r => { const q = indexedDB.open('SpendrDB'); q.onsuccess = () => { const t = q.result.transaction('meta').objectStore('meta').get('yearPlan'); t.onsuccess = () => r(t.result?.value ?? null) } })`)
    check('a preview takes nothing: no plan is kept', plan === null, JSON.stringify(plan ?? {}).slice(0, 200))

    // A monthly Wrapped of the plan's year ends on it: keep a plan for this year by hand to read last month's.
    await S.evaluate(`new Promise(r => { const q = indexedDB.open('SpendrDB'); q.onsuccess = () => { const s = q.result.transaction('meta', 'readwrite').objectStore('meta'); s.put({ key: 'yearPlan', value: { year: ${YEAR}, acceptedAt: new Date().toISOString(), moves: [{ kind: 'repeats', title: 'Look again at 3 repeat charges', why: '', worth: 1, worthLabel: '', art: 'repeat', on: true }] }, updatedAt: new Date().toISOString() }).onsuccess = () => r(true) } })`)
    await S.goto(APP + '/recap', 3000)
    await S.until(`/Slide 1 of/.test(document.querySelector('[role=dialog][aria-modal] [aria-live=polite]')?.textContent ?? '')`, 30000)
    await key(' ')
    const n = Number((await slideName()).match(/of (\d+)/)?.[1] ?? 0)
    for (let i = 1; i < n - 1; i++) { await key('ArrowRight'); await sleep(150) }
    await sleep(700)
    check('the monthly Wrapped ends on the plan, before its summary', new RegExp(`Your ${YEAR} plan`).test(await text()), (await slideName()))
    await S.shot('yw-monthly-plan-check.png')
  }

  const errs = S.consoleLog.filter(l => ['error', 'exception'].includes(l.type) && !/favicon|Failed to load resource|ERR_|net::/.test(l.text))
  check('nothing logged as an error', errs.length === 0, JSON.stringify(errs.slice(0, 3)).slice(0, 500))
} catch (e) {
  console.log('SCRIPT ERROR', e.message)
  await S.shot('yw-error.png').catch(() => {})
} finally {
  console.log(`\n${all.filter(Boolean).length}/${all.length} passed`)
  await S.close()
}
