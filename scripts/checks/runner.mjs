/**
 * Runs the AST checkers over a list of files, reading and parsing each file
 * once.
 *
 * Every checker used to be a program of its own: it read all of src, parsed it,
 * walked it and exited, and check.mjs started each of them once per batch of
 * 300 files. That was about thirty Node processes and six parses of every file
 * for one `npm run check`, on a machine that is often doing something else.
 *
 * A checker is an object:
 *
 *   name    what check.mjs prints
 *   ok      the line for a clean run
 *   css     true if it wants stylesheets as well as source
 *   create  given `say`, returns { file, end }. `file` is called once for each
 *           file with { file, src, ast }, `end` once after the last. Each call
 *           to `say` is one problem.
 *
 * Nothing here keeps a file's syntax tree once its checkers are done with it,
 * and a checker must not either: all of src held at once is over a gigabyte.
 */
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parse } from '@babel/parser'

import { pluginsFor, SOURCE_FILE, SRC } from './source.mjs'

const ROOT = join(SRC, '..')

/** Every source file and stylesheet under src, relative to the root. */
export function collect(dir = SRC, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) collect(full, out)
    else if (SOURCE_FILE.test(name) || name.endsWith('.css')) out.push(relative(ROOT, full))
  }
  return out
}

export const parseSource = (file, src) => parse(src, { sourceType: 'module', plugins: pluginsFor(file) })

/**
 * @param {Array<{name: string, css?: boolean, create: Function}>} checkers
 * @param {string[]} files
 * @returns {{unread: string[], said: Map<string, string[]>}} the files that would
 *   not parse, and what each checker said
 */
export function runCheckers(checkers, files) {
  const unread = []
  const said = new Map(checkers.map(c => [c.name, []]))
  const running = checkers.map(c => ({ css: c.css, ...c.create(line => said.get(c.name).push(line)) }))

  for (const file of files) {
    const src = readFileSync(resolve(ROOT, file), 'utf8')
    if (file.endsWith('.css')) {
      for (const c of running) if (c.css) c.file({ file, src, ast: null })
      continue
    }
    let ast
    try {
      ast = parseSource(file, src)
    } catch (e) {
      unread.push(`PARSE    ${file}  ${e.message}`)
      continue
    }
    for (const c of running) c.file({ file, src, ast })
  }
  for (const c of running) c.end?.()
  return { unread, said }
}

/**
 * Lets one checker be run by itself, over the files named or all of src:
 *
 *   node scripts/checks/designcheck.mjs src/features/budget/components/Budget.tsx
 *
 * Does nothing when the checker is only being imported.
 */
export function runAlone(checker, url) {
  // Its real path, as the url is: through a link the two differ, and nothing would be checked.
  if (!process.argv[1] || realpathSync(process.argv[1]) !== realpathSync(fileURLToPath(url))) return
  const named = process.argv.slice(2).map(f => relative(ROOT, resolve(f)))
  const files = (named.length ? named : collect()).filter(f => checker.css || !f.endsWith('.css'))
  const { unread, said } = runCheckers([checker], files)
  const lines = [...unread, ...said.get(checker.name)]
  for (const line of lines) console.log(line)
  console.log(
    lines.length
      ? `\n${lines.length} problem(s) across ${files.length} files`
      : `${checker.ok}, across ${files.length} files`,
  )
  process.exitCode = lines.length ? 1 : 0
}
