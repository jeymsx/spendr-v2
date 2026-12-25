import { execFile } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

/** Real processes, since what is tested is that they keep out of each other's way. */

const TURN = fileURLToPath(new URL('./turn.mjs', import.meta.url))
/** No process has this number: Linux stops at four million. */
const NOBODY = 4_194_305
let dir = ''

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'turn-test-'))
  mkdirSync(turns())
  // Writes when it starts and stops, and leaves with the code it is given.
  writeFileSync(
    join(dir, 'work.mjs'),
    `import { appendFileSync } from 'node:fs'
     const [log, ms, code] = process.argv.slice(2)
     appendFileSync(log, '+')
     setTimeout(() => { appendFileSync(log, '-'); process.exit(Number(code)) }, Number(ms))`,
  )
})
afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))

const turns = () => join(dir, 'turns')
const log = () => join(dir, 'log.txt')

/** A turn already there: who has it, or whatever else is in the file. */
const taken = (who: object | string, age = 0) => {
  const file = join(turns(), '0.json')
  writeFileSync(file, typeof who === 'string' ? who : JSON.stringify({ what: 'vitest in here', ...who }))
  const when = new Date(Date.now() - age)
  utimesSync(file, when, when)
}

/** Whatever the run these tests are part of was given does not reach them. */
const CLEAN = { ...process.env, CI: '', SPENDR_TURNS: '2', SPENDR_TURNS_WAIT: '60' }

/** One turn to share, and a second's patience. */
const ONE = { SPENDR_TURNS: '1', SPENDR_TURNS_WAIT: '1' }

function run(env: Record<string, string> = {}, ms = 10, code = 0) {
  return new Promise<{ code: number; said: string }>(done => {
    execFile(
      process.execPath,
      [TURN, join(dir, 'work.mjs'), log(), String(ms), String(code)],
      { env: { ...CLEAN, SPENDR_TURNS_DIR: turns(), ...env } },
      (err, _out, said) => done({ code: typeof err?.code === 'number' ? err.code : 0, said }),
    )
  })
}

/** The most that were running at one moment. */
const most = () => {
  let now = 0
  let top = 0
  for (const mark of readFileSync(log(), 'utf8')) {
    now += mark === '+' ? 1 : -1
    top = Math.max(top, now)
  }
  return top
}

describe('taking turns', { timeout: 60_000 }, () => {
  it('never runs more at once than it is allowed, and runs them all', async () => {
    const all = await Promise.all(Array.from({ length: 5 }, () => run({ SPENDR_TURNS: '2' }, 300)))
    expect(all.map(r => r.code)).toEqual([0, 0, 0, 0, 0])
    expect(readFileSync(log(), 'utf8')).toHaveLength(10)
    expect(most()).toBeLessThanOrEqual(2)
    expect(readdirSync(turns())).toEqual([])
  })

  it('passes on how the command ended, so a failing check still fails', async () => {
    expect((await run({}, 10, 3)).code).toBe(3)
  })

  it('says who it is waiting for, and goes ahead when it has waited long enough', async () => {
    taken({ pid: process.pid, since: Date.now() })
    const r = await run(ONE)
    expect(r.said).toContain('waiting for one of: vitest in here')
    expect(r.said).toContain('going ahead')
    // Not its turn to give back.
    expect(readdirSync(turns())).toEqual(['0.json'])
  })

  it('still waits when what had the turn was stopped but what it started was not', async () => {
    taken({ pid: NOBODY, child: process.pid, since: Date.now() })
    expect((await run(ONE)).said).toContain('waiting')
  })

  it.each([
    ['its process has gone', () => taken({ pid: NOBODY, since: Date.now() })],
    [
      'it is older than any run, whoever has that number now',
      () => taken({ pid: process.pid, since: Date.now() - 31 * 60_000 }),
    ],
    ['it is empty, as a crash can leave it', () => taken('', 60_000)],
  ])('takes over a turn when %s', async (_why, leave) => {
    leave()
    const r = await run(ONE)
    expect(r).toEqual({ code: 0, said: '' })
    expect(readdirSync(turns())).toEqual([])
  })

  it('runs all the same when the folder cannot be used', async () => {
    writeFileSync(join(dir, 'a-file'), '')
    const r = await run({ SPENDR_TURNS_DIR: join(dir, 'a-file') })
    expect(r.code).toBe(0)
    expect(r.said).toContain('going ahead without one')
  })

  it.each([
    ['goes ahead with', ['run', 'src/db/bills.test.ts'], false],
    ['goes ahead with', ['run', '--maxWorkers', '1', 'src/db/bills.test.ts'], false],
    ['waits with', ['run'], true],
    ['waits with', ['run', '--outputFile', 'out/r.json'], true],
    ['waits with', ['run', '-t', 'income/expense'], true],
  ])('%s vitest %j: only a run that names its files is small', async (_what, args, waits) => {
    taken({ pid: process.pid, since: Date.now() })
    const script = join(dir, 'vitest.mjs')
    writeFileSync(script, '')
    const said = await new Promise<string>(done => {
      const env = { ...CLEAN, ...ONE, SPENDR_TURNS_DIR: turns() }
      execFile(process.execPath, [TURN, script, ...args], { env }, (_err, _out, err) => done(err))
    })
    expect(said.includes('waiting')).toBe(waits)
  })

  it('does not wait in CI', async () => {
    taken({ pid: process.pid, since: Date.now() })
    expect(await run({ ...ONE, CI: 'true' })).toEqual({ code: 0, said: '' })
  })
})
