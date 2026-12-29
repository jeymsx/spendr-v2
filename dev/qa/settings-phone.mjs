// The phone's Settings: the same short page for everybody, with the developer's
// things behind one row, Recently deleted only while it holds something, and the
// fine print at the foot. THEME=light|dark, W=width.
import { session, sleep, APP } from './harness.mjs'

const W = Number(process.env.W || 393)
const THEME = process.env.THEME || 'dark'
const S = await session()
const ok = []
const check = (name, pass, detail = '') => {
  ok.push(!!pass)
  console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : detail)
}
const text = () => S.evaluate(`document.getElementById('app-main').innerText`)
const tap = re =>
  S.evaluate(
    `(() => { const b = [...document.querySelectorAll('button, a')].find(b => ${re}.test(b.textContent.trim())); b?.click(); return !!b })()`,
  )
const open = async (path, ready) => {
  await S.goto(APP + path, 1200)
  return S.until(`${ready}.test(document.body.innerText)`, 30000)
}
const who = dev =>
  S.evaluate(
    `localStorage.setItem('spendr-view-mode','phone'); localStorage.setItem('spendr-theme','${THEME}'); ${dev ? `localStorage.setItem('spendr-developer','1')` : `localStorage.removeItem('spendr-developer')`}`,
  )

try {
  await S.send('Emulation.setDeviceMetricsOverride', { width: W, height: 852, deviceScaleFactor: 2, mobile: true })
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)

  // ── Everybody ──
  await who(false)
  await open('/settings', '/Help centre/')
  let page = await text()
  check('no Developer row for someone else', !/Developer|Error log|Design system|Wrapped preview/.test(page), page)
  check('nothing deleted, no Recently deleted row', !/Recently deleted/.test(page))
  check(
    'the first setting is in the top half of the screen',
    (await S.evaluate(
      `[...document.querySelectorAll('button')].find(b => /^Categories/.test(b.textContent)).getBoundingClientRect().top`,
    )) <
      852 / 2,
  )
  check(
    'nothing runs off the side',
    (await S.evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)) <= 0,
  )
  await S.shot(`settings-phone-${THEME}-${W}.png`)
  for (const [word, shows] of [
    ['Privacy', 'What we store|Privacy'],
    ['Terms', 'Terms of use'],
  ]) {
    await tap(`/^${word}$/`)
    check(
      `${word} opens from the foot`,
      await S.until(`/${shows}/.test(document.querySelector('[role=dialog]')?.innerText ?? '')`, 8000),
    )
    await open('/settings', '/Help centre/')
  }
  await tap('/^What’s new$/')
  check('and What’s new beside it', await S.until(`location.pathname === '/settings/changelog'`, 8000))
  await S.goto(APP + '/settings/developer', 1200)
  check(
    'someone else is sent back from the Developer page',
    await S.until(`location.pathname === '/settings' && /Help centre/.test(document.body.innerText)`, 15000),
  )

  // ── Something deleted ──
  await S.evaluate(`(async () => {
    const { default: db } = await import('/src/db/db.ts')
    const { moveToTrash } = await import('/src/db/trash.ts')
    await moveToTrash([(await db.transactions.toArray()).find(t => t.type === 'expense')])
  })()`)
  await open('/settings', '/Help centre/')
  check(
    'one deleted: the row is back, with its count',
    await S.until(`/Recently deleted\\s*1 deleted/.test(document.body.innerText)`, 8000),
  )

  // ── The developer ──
  await who(true)
  await open('/settings', '/Help centre/')
  page = await text()
  check(
    'one Developer row, and none of the three',
    /Developer/.test(page) && !/Error log|Design system|Wrapped preview/.test(page),
    page,
  )
  await tap('/^Developer/')
  await S.until(`location.pathname === '/settings/developer' && /Error log/.test(document.body.innerText)`, 15000)
  page = await text()
  check(
    'its page has all three, and Wrapped is no longer one of them',
    ['Bug reports & ideas', 'Error log', 'Design system'].every(t => page.includes(t)) && !/Wrapped/.test(page),
    page,
  )
  await sleep(500)
  await S.shot(`settings-phone-${THEME}-${W}-developer.png`)
  await tap('/^Error log/')
  check(
    'the error log opens',
    await S.until(`/Nothing has gone wrong|Errors Spendr noticed/.test(document.body.innerText)`, 8000),
  )
} catch (e) {
  check('the run finished', false, String(e?.stack ?? e))
}
await S.close()
console.log(`${ok.filter(Boolean).length}/${ok.length} passed`)
process.exit(ok.every(Boolean) ? 0 : 1)
