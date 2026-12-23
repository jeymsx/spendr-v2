// Recurring says real dates with its suggestions last; Debts says what for and when; a day in Transactions says what it came to; Goals say what each needs a month; a day's badges and milestones are one line.
// PART=phone|desktop, W=width, THEME=light|dark, STYLE=vivid|flat.
import { session, sleep, APP } from './harness.mjs'

const PART = process.env.PART || 'phone'
const W = Number(process.env.W || (PART === 'phone' ? 393 : 1440))
const THEME = process.env.THEME || 'dark'
const STYLE = process.env.STYLE || 'vivid'
const PHONE = PART === 'phone'
const S = await session()
const ok = []
const check = (name, pass, detail = '') => {
  ok.push(!!pass)
  console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : detail)
}
const tag = `${PART}-${W}-${THEME}${STYLE === 'flat' ? '-flat' : ''}`
/** Anything off the right edge, any figure or date cut short, and any two texts drawn over each other. */
const wrong = () =>
  S.evaluate(`(() => {
    const w = document.documentElement.clientWidth
    const seen = [...document.querySelectorAll('#root button *, #root td *, #root p, #root h2')].filter(e => e.getBoundingClientRect().width && !e.closest('svg, .no-scrollbar'))
    const off = seen.find(e => e.getBoundingClientRect().right > w + 1)
    if (off) return 'off the edge: ' + off.textContent.slice(0, 60)
    const cut = seen.find(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'ellipsis' && (/^[+−]?₱/.test(e.textContent) || /^(Due|Next|\\d+ days? overdue|\\d+ overdue)/.test(e.textContent)) && !/ · /.test(e.textContent))
    if (cut) return 'cut short: ' + cut.textContent.slice(0, 60)
    // The words themselves, clipped to whatever hides their overflow: a box can sit clear while its text runs on.
    const words = []
    const walk = document.createTreeWalker(document.getElementById('root'), NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement
      const row = el.closest('button, tr, a')
      const said = walk.currentNode.data.trim()
      if (!row || !said || el.closest('svg, .sr-only, nav')) continue
      const range = document.createRange()
      range.selectNodeContents(walk.currentNode)
      let { left, right, top, bottom } = range.getBoundingClientRect()
      let line = Infinity
      for (let e = el; e && e !== row; e = e.parentElement) {
        if (getComputedStyle(e).overflowX === 'visible') continue
        const box = e.getBoundingClientRect()
        line = Math.min(line, box.width)
        left = Math.max(left, box.left)
        right = Math.min(right, box.right)
      }
      // A line may end in dots, but not be down to its first letters; an amount or a date is whole or wrong.
      const whole = range.getBoundingClientRect().width
      // A name cut in the middle is two pieces of one line, which carries the name as its title.
      const named = el.closest('[title]')
      if (named && row.contains(named)) line = named.getBoundingClientRect().width
      if (whole > 36 && line < 36) return 'squeezed to nothing: ' + said.slice(0, 60)
      if (whole - (right - left) > 2 && /₱|overdue|tomorrow|today|^(Due|Next due|In \\d+ days)/i.test(said) && !/ · /.test(said)) return 'cut short: ' + said.slice(0, 60)
      if (right - left > 1) words.push({ row, left, right, top, bottom, text: walk.currentNode.data })
    }
    for (let i = 0; i < words.length; i++)
      for (let j = i + 1; j < words.length && words[j].row === words[i].row; j++) {
        const [a, b] = [words[i], words[j]]
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4)
          return 'on top of each other: ' + a.text.slice(0, 30) + ' / ' + b.text.slice(0, 30)
      }
    return ''
  })()`)
let moves = 0
const open = async (path, ready, name) => {
  // The first page is loaded, the rest are moved to inside the app, as a person would: a load each took most of the run.
  if (!moves++) await S.goto(APP + path, 300)
  else
    await S.evaluate(
      `history.pushState({ idx: ${moves} }, '', '${path}'); window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }))`,
    )
  await S.until(`${ready}.test(document.getElementById('root').innerText)`, 30000)
  await sleep(900)
  const bad = await wrong()
  check(`${name} fits ${W}px`, !bad, bad)
  await S.shot(`lists-${name}-${tag}.png`)
  return S.evaluate(`document.getElementById('root').innerText`)
}

try {
  await S.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: PHONE ? 1700 : 1100,
    deviceScaleFactor: PHONE ? 2 : 1,
    mobile: PHONE,
  })
  await S.send('Page.navigate', { url: APP + '/dev/seed-sample-data.html' })
  await S.until(`document.getElementById('status')?.textContent.startsWith('Sample data loaded')`, 60000)
  const want = JSON.parse(
    await S.evaluate(`(async () => {
      const { default: db } = await import('/src/db/db.ts')
      await db.meta.put({ key: 'whatsNewSeen', value: (await (await fetch('/package.json')).json()).version })
      await db.meta.put({ key: 'yearWrappedSeen', value: new Date().getFullYear() })
      localStorage.setItem('spendr-view-mode', '${PART}'); localStorage.setItem('spendr-theme', '${THEME}'); localStorage.setItem('spendr-style', '${STYLE}')
      const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d }
      const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
      const words = d => d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
      const made = day(-3).toISOString()
      await db.recurring.bulkAdd([
        { name: 'Homeowners association dues, Phase 2', type: 'expense', category: 'Bills', amount: 12850.5, frequency: 'monthly', nextDate: iso(day(12)), account: 'BPI', active: true, synced: 0 },
        { name: 'Gym', type: 'expense', category: 'Bills', amount: 1500, frequency: 'monthly', nextDate: iso(day(-2)), account: 'BPI Credit', active: true, synced: 0 },
      ])
      await db.debts.bulkAdd([
        { contact: 'Aleksandra Wisniewska-Kowalczyk', amount: 128450.75, amountPaid: 0, type: 'owed_to_me', dueDate: iso(day(-9)), notes: 'Half of the deposit on the Baguio house', createdAt: made, synced: 0 },
        { contact: 'Jo', amount: 300, amountPaid: 0, type: 'i_owe', dueDate: iso(day(30)), notes: 'Pizza', createdAt: made, synced: 0 },
        { contact: 'Jo', amount: 450, amountPaid: 0, type: 'i_owe', dueDate: iso(day(20)), notes: 'Movie', createdAt: made, synced: 0 },
        { contact: 'Lea', amount: 900, amountPaid: 0, type: 'owed_to_me', dueDate: null, notes: null, createdAt: made, synced: 0 },
      ])
      const goal = (name, icon, target, targetDate, priority, accounts = ['Maya Savings']) => ({ name, icon, target, targetDate, priority, accounts, synced: 0 })
      await db.goals.bulkAdd([
        goal('Emergency fund for the whole family', '🛟', 250000, null, 2),
        goal('New laptop', '💻', 65000, iso(day(12)), 3),
        goal('Bike', '🚲', 18000, iso(day(-40)), 4),
        goal('Piano', '🎹', 40000, iso(day(200)), 5, []),
      ])
      // Every spending row of the newest day that has one, added up the long way.
      const t = await db.transactions.toArray()
      const key = r => iso(new Date(r.date))
      const today = iso(new Date())
      const plain = t.filter(r => key(r) <= today && r.type === 'expense' && !r.adjust && !r.installmentId && !/\\(\\d+\\/\\d+\\)/.test(r.description ?? ''))
      const days = [...new Set(t.filter(r => key(r) <= today).map(key))].sort().reverse()
      const pick = days.find(d => { const all = t.filter(r => key(r) === d); return all.some(r => plain.includes(r)) && all.every(r => plain.includes(r) || r.type === 'transfer') })
      const sum = plain.filter(r => key(r) === pick).reduce((s, r) => s + (r.baseAmount ?? r.amount), 0)
      return JSON.stringify({ sum: sum.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), hoa: words(day(12)), jo: words(day(20)) })
    })()`),
  )

  // ── Recurring ──
  const rec = await open('/recurring', '/Meralco/', 'recurring')
  check('no bill is a count of weeks away', !/\b\d+ weeks?\b/.test(rec), rec.match(/.*\b\d+ weeks?\b.*/)?.[0])
  check('a bill two weeks off says its date', rec.includes(want.hoa), want.hoa)
  check('a late one says how late, in words', /2 days overdue/.test(rec) && !/\dd overdue/.test(rec))
  if (PHONE) {
    const at = s => rec.indexOf(s)
    check(
      'suggestions come under your own list',
      at('Left in') > 0 && (at('Spotted in your history') < 0 || at('Spotted in your history') > at('Left in')),
    )
  }

  // ── Debts ──
  const debts = await open('/debts', '/Ben/', 'debts')
  check('it says who owes whom overall, in words', /Owed to you overall|You owe overall/.test(debts))
  check('with no "net position" or "against you"', !/Net position|Against you|In your favour/i.test(debts))
  check('a debt says what it is for', /Concert ticket/.test(debts))
  check(
    'and when it is due',
    /Due (Dec|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) \d|Dec 28|days overdue/.test(debts),
  )
  check('two debts with one person are counted', /2 debts/.test(debts))
  if (PHONE) {
    check('with the one that comes first', debts.includes(`Next due ${want.jo}`), want.jo)
    check('a late one says how late', /9 days overdue/.test(debts))
    check('one with no note or date says since when', /Since /.test(debts))
  }

  // ── Transactions ──
  const tx = await open('/transactions', '/Angkas/', 'transactions')
  check('a day has no count of txns', !/\d txns?\b/.test(tx))
  check('it says what the day came to', tx.includes(`−₱${want.sum}`), want.sum)
  if (PHONE) {
    await S.evaluate(`document.querySelector('[aria-label="Switch to calendar view"]').click()`)
    await sleep(700)
    await S.evaluate(
      `[...document.querySelectorAll('#root [data-day]')].filter(b => !/money in/.test(b.getAttribute('aria-label'))).pop().click()`,
    )
    await sleep(500)
    const cal = await S.evaluate(`document.getElementById('root').innerText`)
    check('and so does a day picked in the calendar', /−₱[\d,.]+/.test(cal) && !/\d txns?\b/.test(cal))
    await S.shot(`lists-calendar-${tag}.png`)
  }

  // ── Goals ──
  const goals = await open('/goals', '/Japan trip/', 'goals')
  check('a goal with a date says what it needs a month', /₱[\d,.]+K? a month/.test(goals))
  check('one in its last month says how much by when', new RegExp(`₱[\\d,.]+K? by ${want.hoa}`).test(goals), want.hoa)
  check(
    'and the others say why there is none',
    /No date set/.test(goals) && /Past its date/.test(goals) && /No account attached/.test(goals),
  )

  // ── Notifications ──
  const feed = await open('/notifications', '/badges and milestones/', 'notifications')
  check('badges and milestones share a line', /^\d+ badges and milestones$/m.test(feed))
  check('and name two or three of them', / and \d+ more|, .* and /.test(feed))
  const tall = await S.evaluate(
    `[...document.querySelectorAll('#root button span')].filter(e => /^\\d+ badges and milestones$/.test(e.textContent)).pop().getClientRects().length > 0 && [...document.querySelectorAll('#root button span')].filter(e => /^\\d+ badges and milestones$/.test(e.textContent)).pop().offsetHeight`,
  )
  check('its title is one line high', W < 360 || (tall > 0 && tall < 26), tall)
  await S.evaluate(
    `[...document.querySelectorAll('#root button')].find(b => /badges and milestones/.test(b.innerText)).click()`,
  )
  await sleep(900)
  check('the line opens Achievements', (await S.evaluate('location.pathname')) === '/achievements')
} catch (e) {
  check('the check ran to the end', false, e.stack ?? e.message)
}
console.log(`${ok.filter(Boolean).length}/${ok.length} (${tag})`)
await S.close()
process.exit(ok.every(Boolean) ? 0 : 1)
