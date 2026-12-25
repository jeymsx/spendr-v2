#!/usr/bin/env node
/**
 * Run the type checker and the six AST checkers over src/**.
 *
 * These exist because `vite build` succeeding proves nothing about whether the
 * app runs: esbuild transforms each module in isolation, so an identifier that
 * is never bound is legal JS until it executes. Real crashes that shipped past
 * a green build include three `showToast` ReferenceErrors, a `<Backdrop>` used
 * but never defined, and an `<OverdrawWarningSheet>` reading state from a
 * sibling component.
 *
 * importcheck is the mirror image: it catches what a green `npm run check` and
 * a clean eslint BOTH miss, because an import statement binds its identifiers
 * and every scope-based analysis therefore sees a valid binding. Only reading
 * the target module's real exports finds it.
 *
 * designcheck is the odd one out - it is about design drift rather than
 * crashes, and it ran as `npm run design` on its own while 18 real problems
 * remained, because a check that fails on a clean tree gets switched off. They
 * are fixed, so it gates now. This session alone they caught an undefined `<SegTabs>`,
 * fourteen unbound identifiers in a form, two parse failures from a mangled
 * import, and a `tplCat` that never existed.
 *
 * typecheck is `tsc --noEmit` under `strict`, over the app (tsconfig.json) and
 * the Vite config (tsconfig.node.json). Nothing is emitted and no file is
 * transformed - esbuild strips the types - so it can only ever fail a build,
 * never change one. It runs FIRST because it is the cheapest way to
 * find the largest class of mistake, and because a type error usually
 * explains whatever the other six are about to complain about.
 *
 * The other six run together in this process, over one parse of each file
 * (runner.mjs), rather than each in a process of its own.
 *
 *   npm run check
 *   npm run check -- --no-types   the AST checkers alone, for CI, where the
 *                                 type check has just run as its own step
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { join } from 'node:path'

import { copycheck } from './copycheck.mjs'
import { designcheck } from './designcheck.mjs'
import { hookcheck } from './hookcheck.mjs'
import { importcheck } from './importcheck.mjs'
import { collect, runCheckers } from './runner.mjs'
import { scopecheck } from './scopecheck.mjs'
import { SRC } from './source.mjs'
import { tdzcheck } from './tdzcheck.mjs'

const ROOT = join(SRC, '..')
const CHECKERS = [scopecheck, tdzcheck, hookcheck, importcheck, designcheck, copycheck]

let failed = 0
const ok = (name, verdict) => console.log(`ok    ${name.padEnd(11)} ${verdict}`)
const fail = (name, verdict, lines) => {
  failed++
  console.log(`FAIL  ${name.padEnd(11)} ${verdict}`)
  for (const line of lines) console.log(`        ${line}`)
}

/* tsc first, and in a process of its own, so its memory is given back before
   the rest starts. Its own file, not npx: npx is npm starting up to find it. */
if (!process.argv.includes('--no-types')) {
  const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc')
  const errors = []
  for (const project of ['tsconfig.json', 'tsconfig.node.json']) {
    const r = spawnSync(process.execPath, [tsc, '-p', project], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim()
    const found = out.split('\n').filter(l => /error TS[0-9]+/.test(l))
    errors.push(...found)
    // Out of memory, or stopped: no error lines, and not a pass either.
    if (r.status !== 0 && !found.length)
      errors.push(`tsc did not finish (${r.signal ?? `exit ${r.status}`}) ${out.slice(-300)}`)
  }
  if (errors.length) {
    const lines = errors.slice(0, 25).map(l => `TYPE ${l}`)
    if (errors.length > 25) lines.push(`... and ${errors.length - 25} more`)
    fail('typecheck', `${errors.length} type error(s)`, lines)
  } else ok('typecheck', 'OK - no type errors, strict')
}

const files = collect()
const sources = files.filter(f => !f.endsWith('.css')).length
const { unread, said } = runCheckers(CHECKERS, files)

// A file that does not parse is skipped by every checker, so it is a failure of its own.
if (unread.length) fail('parse', `${unread.length} file(s) could not be read`, unread)
for (const checker of CHECKERS) {
  const lines = said.get(checker.name)
  if (lines.length) fail(checker.name, `${lines.length} problem(s)`, lines)
  else ok(checker.name, `${checker.ok}, across ${sources} files`)
}

console.log(`\n${sources} files checked`)
process.exit(failed ? 1 : 0)
