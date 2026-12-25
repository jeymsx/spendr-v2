/**
 * Runs something heavy when it is its turn: two at a time on one computer.
 *
 *   node scripts/turn.mjs node_modules/vitest/vitest.mjs run
 *
 * `npm test`, `npm run check` and `npm run build` go through here. Several
 * copies of the repo are often worked on at once, each running its own, and
 * past about four together they ask for more memory than there is: the machine
 * swaps, each takes four times as long, and tests are reported as never having
 * started. Two at a time all finish sooner than eight at once.
 *
 * A turn is a file in the temp folder with the number of the process that has
 * it, so it holds across every copy of the repo, and one whose process has
 * gone is free again. Nobody waits for ever: after five minutes it runs anyway.
 *
 * A test run that names its files does not wait: it is small, and somebody is
 * watching it. CI does not wait: it has a machine to itself. SPENDR_TURNS=4
 * allows four at a time, and SPENDR_TURNS=0 does not wait at all.
 *
 * What it says goes to the error stream, so a report on the other stays a report.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir, uptime } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = process.env.SPENDR_TURNS_DIR ?? join(tmpdir(), 'spendr-turns')
const PATIENCE = Number(process.env.SPENDR_TURNS_WAIT ?? 5 * 60) * 1000
const LOOK_EVERY = 1000
/** Longer than any run takes, so a turn this old is not one. */
const TOO_OLD = 30 * 60 * 1000
/** Longer than it takes to write a turn, so one that still cannot be read is damaged. */
const SETTLED = 5000

const [named, ...args] = process.argv.slice(2)
if (!named) {
  console.error('Say what to run: node scripts/turn.mjs <script.mjs> [arguments]')
  process.exit(2)
}

/** The script, here or in a folder above: a copy of the repo with nothing
    installed uses the packages of the one it is inside, as npm would. */
function find(path) {
  for (let at = process.cwd(); ; at = dirname(at)) {
    if (existsSync(join(at, path))) return join(at, path)
    if (at === dirname(at)) return resolve(path)
  }
}
const script = find(named)

/* Not what follows an option: `--outputFile out/r.json` and `-t "income/expense"`
   have a slash too, and run every test. */
const small =
  /vitest/.test(basename(named)) &&
  args.some((arg, i) => !arg.startsWith('-') && !args[i - 1]?.startsWith('-') && /[\\/]|\.test\b/.test(arg))
const LIMIT = process.env.CI || small ? 0 : Number(process.env.SPENDR_TURNS ?? 2)

const alive = pid => {
  if (!pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    // There, but another user's.
    return e.code === 'EPERM'
  }
}

/** Whether a turn is still somebody's. A process number is not enough: they are
    handed out again, and all of them are after a restart. */
const held = who =>
  who.pid !== process.pid &&
  Date.now() - who.since < TOO_OLD &&
  who.since > Date.now() - uptime() * 1000 &&
  (alive(who.pid) || alive(who.child))

const read = file => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/** Clears a turn that is nobody's. Moved aside first and looked at again, so
    one somebody else has just cleared and taken is put back, not cleared too. */
function clear(file, gone) {
  const aside = `${file}.${process.pid}`
  try {
    renameSync(file, aside)
    if (read(aside)?.pid === gone?.pid) rmSync(aside, { force: true })
    else renameSync(aside, file)
  } catch {
    /* somebody else is seeing to it */
  }
}

/** Takes a free turn and returns its file, or returns who has them all. */
function take(what) {
  const busy = []
  for (let i = 0; i < LIMIT; i++) {
    const file = join(DIR, `${i}.json`)
    const written = statSync(file, { throwIfNoEntry: false })?.mtimeMs
    if (written) {
      const who = read(file)
      if (who ? held(who) : Date.now() - written < SETTLED) {
        busy.push(who ?? { what: 'one just starting', since: written })
        continue
      }
      clear(file, who)
    }
    try {
      writeFileSync(file, JSON.stringify({ pid: process.pid, what, since: Date.now() }), { flag: 'wx' })
      return { file, busy }
    } catch (e) {
      // Somebody was quicker. Anything else is a folder that cannot be used, and waiting will not mend it.
      if (!['EEXIST', 'EPERM', 'EBUSY'].includes(e.code)) throw e
    }
  }
  return { file: null, busy }
}

const what = `${basename(named).replace(/\.m?js$/, '')} in ${basename(join(fileURLToPath(import.meta.url), '..', '..'))}`
let turn = null
if (LIMIT > 0) {
  try {
    mkdirSync(DIR, { recursive: true })
    const asked = Date.now()
    let told = false
    for (;;) {
      const { file, busy } = take(what)
      turn = file
      if (turn) break
      if (Date.now() - asked > PATIENCE) {
        console.error('[turn] waited long enough, going ahead')
        break
      }
      if (!told) {
        told = true
        const who = busy.map(b => `${b.what}, ${Math.round((Date.now() - b.since) / 1000)}s so far`).join('; ')
        console.error(`[turn] waiting for one of: ${who || 'the others'} (SPENDR_TURNS=0 to not wait)`)
      }
      await new Promise(r => setTimeout(r, LOOK_EVERY))
    }
  } catch (e) {
    console.error(`[turn] going ahead without one: ${e.message}`)
  }
}

process.once('exit', () => {
  try {
    if (turn && read(turn)?.pid === process.pid) rmSync(turn, { force: true })
  } catch {
    /* open in a virus scanner, say: the next to look clears it */
  }
})

const child = spawn(process.execPath, [script, ...args], { stdio: 'inherit' })
// So the turn is still held if this is stopped by force and what it started is not.
if (turn) {
  try {
    writeFileSync(turn, JSON.stringify({ pid: process.pid, child: child.pid, what, since: Date.now() }))
  } catch {
    /* it holds as it is */
  }
}
// Ctrl+C reaches the child by itself, and it tidies up: this follows it out.
process.on('SIGINT', () => {})
for (const signal of ['SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal))
child.once('error', e => {
  console.error(e.message)
  process.exit(1)
})
child.once('exit', (code, signal) => process.exit(signal ? 1 : code))
