/**
 * A second copy of the repo to work in, without a second install.
 *
 *   node scripts/tools/worktree.mjs add fix/typo            from origin/main
 *   node scripts/tools/worktree.mjs add fix/typo my-branch  from another branch
 *   node scripts/tools/worktree.mjs remove typo             from the main copy
 *
 * It goes in .claude/worktrees/, named after the last part of the branch. A
 * branch that is already there is opened as it is.
 *
 * `npm ci` in a new copy takes minutes and writes tens of thousands of files,
 * and several at once took up to 27 minutes each. A copy on the same lockfile
 * needs the very same node_modules, so it gets a link to the main one. One
 * that changes dependencies needs its own: this says so, and links nothing.
 *
 * Use `remove` for a copy made here, not `git worktree remove`: the link has to
 * go first, or what clears the folder can follow it and empty the real
 * node_modules. It stops, and changes nothing, when anything in the copy would
 * be lost with it, files git ignores included.
 */
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs'
import { join, relative, resolve } from 'node:path'

const stop = message => {
  console.error(message)
  process.exit(1)
}
const ask = (where, ...args) =>
  execFileSync('git', ['-C', where, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
const git = (where, ...args) => {
  try {
    return ask(where, ...args)
  } catch (e) {
    return stop(String(e.stderr || e.message).trim())
  }
}
const is = (where, ...args) => {
  try {
    ask(where, ...args)
    return true
  } catch {
    return false
  }
}

// The main copy, whichever one this is run from: its .git is the real folder.
const main = resolve(git('.', 'rev-parse', '--path-format=absolute', '--git-common-dir'), '..')
const [action, name, from = 'origin/main'] = process.argv.slice(2)
if (!['add', 'remove'].includes(action) || !name)
  stop('node scripts/tools/worktree.mjs add <branch> [from], or remove <name>')

const at = join(main, '.claude', 'worktrees', name.split('/').at(-1))
const modules = join(at, 'node_modules')

/** Whether what is installed in the main copy is what a lockfile asks for: npm
    writes down what it put there, which a pulled lockfile can be ahead of. */
function installed(lockfile) {
  const there = join(main, 'node_modules', '.package-lock.json')
  if (!existsSync(there)) return false
  const packages = file => JSON.parse(readFileSync(file, 'utf8')).packages
  const has = packages(there)
  const wants = packages(lockfile)
  return (
    // Every one it asks for, but for those another system needs, which npm leaves out here.
    Object.entries(wants).every(([path, p]) => !path || (has[path] ? has[path].version === p.version : p.optional)) &&
    Object.keys(has).every(path => wants[path])
  )
}

if (action === 'add') {
  if (existsSync(at)) stop(`There is already a copy at ${at}`)
  if (is(main, 'show-ref', '--verify', '--quiet', `refs/heads/${name}`)) git(main, 'worktree', 'add', at, name)
  else git(main, 'worktree', 'add', '--no-track', '-b', name, at, from)
  if (installed(join(at, 'package-lock.json'))) {
    // A junction: Windows asks for no special rights to make one. Elsewhere it is a plain link.
    symlinkSync(join(main, 'node_modules'), modules, 'junction')
    console.log('node_modules is shared with the main copy: do not npm install in here.')
  } else console.log('The main copy has other packages installed than this one asks for: run npm ci in it.')
  console.log(at)
} else {
  if (!existsSync(at)) stop(`No copy at ${at}`)
  // Windows will not delete a folder somebody is standing in, and leaves it half done.
  if (!relative(at, process.cwd()).startsWith('..') && relative(at, process.cwd()) !== resolve(process.cwd()))
    stop(`Run this from the main copy: ${main}`)
  // .native, for the case on disk: Windows finds the folder whichever way it is typed.
  if (realpathSync.native(git(at, 'rev-parse', '--show-toplevel')) !== realpathSync.native(at)) {
    // What is left when a folder could not be deleted: git answers for the copy it is inside.
    if (readdirSync(at).length) stop(`${at} is not a copy of the repo any more. Look at what is in it.`)
    rmdirSync(at)
    console.log(`Removed ${at}, which was empty.`)
    process.exit(0)
  }
  /* Ignored files too: dev/local, .env.local and the like stay on this computer
     and are nowhere else. Not what a build or an install makes again. */
  const made =
    /^!! (node_modules|dist|dev-dist|\.vite|\.cache|public\/flags|.*\/node_modules|site\/(dist|\.astro))\/?$|^!! .*\.(log|tsbuildinfo)$/
  const lost = git(at, 'status', '--porcelain', '--ignored')
    .split('\n')
    .filter(line => line && !made.test(line))
  if (lost.length) stop(`These would be lost with ${at}. Commit them, or move them out:\n${lost.join('\n')}`)
  const branch = is(at, 'symbolic-ref', '-q', 'HEAD')
  if (!branch && !git(at, 'branch', '--all', '--contains', 'HEAD', '--format', '%(refname)').includes('refs/'))
    stop(`${at} has commits that are on no branch. Make one first: git -C "${at}" switch -c <name>`)

  const linked = lstatSync(modules, { throwIfNoEntry: false })?.isSymbolicLink()
  if (linked) unlinkSync(modules)
  try {
    ask(main, 'worktree', 'remove', at)
  } catch (e) {
    // Locked, or a file in it is open. It is still a copy, so it gets its packages back.
    if (linked && existsSync(join(at, '.git'))) symlinkSync(join(main, 'node_modules'), modules, 'junction')
    stop(String(e.stderr || e.message).trim())
  }
  console.log(`Removed ${at}.${branch ? ' Its branch is still there.' : ''}`)
}
