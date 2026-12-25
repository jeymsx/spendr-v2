// Runs browser checks and adds them up.
//
//   node dev/qa/run.mjs                    every check except the ones in NOT_BY_DEFAULT
//   node dev/qa/run.mjs wishlist notes     just these
//   node dev/qa/run.mjs --jobs 3           three at a time
//
// Needs the stand-in and a dev server pointed at it: see README.md.
//
// Two lanes. Checks that sign in share the stand-in, the one fake cloud, so
// they run one at a time and the stand-in is emptied before each: one
// check's synced rows must never meet the next one's first-sync question.
// Checks that stay on the device have nothing to share but the dev server,
// so with --jobs they run side by side, each in its own Chrome.
import { spawn } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { freemem } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const STANDIN = process.env.STANDIN_URL ?? 'http://localhost:54321'
/* Not checks, or not for every run: csp, app-update and layout-shift need a
   production build, website needs the site's dev server, first-draw, readable-text,
   worst-case and even-heights go through every page and take minutes each,
   tap-targets is a list to read rather than a pass or a fail, and gallery
   rewrites the design system's pictures. Name them to run them. */
const NOT_BY_DEFAULT = new Set([
  'harness',
  'fake-mic',
  'seed',
  'seeded',
  'worst-data',
  'state-data',
  'walk',
  'serve',
  'worst-case',
  'even-heights',
  'first-draw',
  'layout-shift',
  'readable-text',
  'run',
  'csp',
  'app-update',
  'website',
  'tap-targets',
  'gallery',
])

const args = process.argv.slice(2)
const jobsAt = args.indexOf('--jobs')
const JOBS = jobsAt >= 0 ? Math.max(1, Number(args[jobsAt + 1]) || 1) : 1
const picked = args.filter((a, i) => a !== '--jobs' && !(jobsAt >= 0 && i === jobsAt + 1))

const all = readdirSync(HERE)
  .filter(f => f.endsWith('.mjs'))
  .map(f => f.replace(/\.mjs$/, ''))
const names = picked.length ? picked : all.filter(n => !NOT_BY_DEFAULT.has(n))
const unknown = names.filter(n => !all.includes(n))
if (unknown.length) {
  console.error(`No such check: ${unknown.join(', ')}`)
  process.exit(2)
}

/** A check that signs in syncs to the stand-in, and one that empties it would empty it under another. */
const usesCloud = (/** @type {string} */ name) =>
  /sb-localhost-auth-token|__reset/.test(readFileSync(join(HERE, `${name}.mjs`), 'utf8'))

/** Free memory below which no further Chrome is started beside one already running: past it the
    computer swaps, and healthy checks fail on time alone. */
const ROOM = 1.5 * 2 ** 30
let running = 0
/** @type {Promise<void>} */
let door = Promise.resolve()
/* One at a time through the door, each counted before the next one looks: lanes
   that all looked at once all saw nothing running, and all went in. It stays
   shut a moment after each, for that Chrome to take its memory. */
const room = () => {
  const inside = door.then(async () => {
    while (running > 0 && freemem() < ROOM) await new Promise(r => setTimeout(r, 2000))
    running++
  })
  door = inside.then(() => new Promise(r => setTimeout(r, 2000)))
  return inside
}

/** @type {Array<{name: string, passed: number, total: number, code: number|null, ms: number}>} */
const rows = []

/** Runs one check, printing its output whole when it ends so side-by-side runs don't interleave. */
async function runOne(/** @type {string} */ name) {
  const started = Date.now()
  const child = spawn(process.execPath, [join(HERE, `${name}.mjs`)], { env: process.env })
  let out = ''
  child.stdout.on('data', c => {
    out += c
  })
  child.stderr.on('data', c => {
    out += c
  })
  // desktop-sweep alone takes seven minutes, more on a busy machine.
  const killer = setTimeout(() => child.kill(), 15 * 60 * 1000)
  const code = await new Promise(r => child.on('close', r))
  clearTimeout(killer)
  running--
  // Counted from the PASS and FAIL lines, which every check prints, rather
  // than from the summaries, which not all of them do. A check that stops
  // early prints SCRIPT ERROR, which counts as a failure too.
  let passed = 0,
    total = 0
  for (const m of out.matchAll(/^(PASS|FAIL|SCRIPT ERROR)\b/gm)) {
    total++
    if (m[1] === 'PASS') passed++
  }
  console.log(`\n── ${name} ──\n${out.trimEnd()}`)
  rows.push({ name, passed, total, code, ms: Date.now() - started })
}

const cloud = names.filter(usesCloud)
const local = names.filter(n => !usesCloud(n))
const runCloud = async () => {
  for (const name of cloud) {
    await room()
    await fetch(`${STANDIN}/__reset`, { method: 'POST' }).catch(() => {})
    await runOne(name)
  }
}
const queue = [...local]
const runLocal = () =>
  Promise.all(
    Array.from({ length: JOBS }, async () => {
      while (queue.length) {
        await room()
        const name = queue.shift()
        if (name) await runOne(name)
        else running-- // The others took the last one while this waited.
      }
    }),
  )
// One at a time means one at a time: without --jobs the lanes take turns.
if (JOBS === 1) {
  await runCloud()
  await runLocal()
} else await Promise.all([runCloud(), runLocal()])

console.log('\n── Summary ──')
const good = (/** @type {typeof rows[number]} */ r) => r.code === 0 && r.total > 0 && r.passed === r.total
for (const r of [...rows].sort((a, b) => a.name.localeCompare(b.name))) {
  console.log(
    `${good(r) ? 'ok  ' : 'FAIL'}  ${r.name.padEnd(26)} ${String(r.passed).padStart(3)}/${String(r.total).padEnd(4)} ${Math.round(r.ms / 1000)}s`,
  )
}
process.exitCode = rows.every(good) ? 0 : 1
