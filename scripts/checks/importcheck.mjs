/**
 * Reports imports of names the target module does not actually export.
 *
 * ── Why the other three checkers cannot see this ──
 *
 * An `import` statement BINDS its identifiers. So every scope-based analysis -
 * eslint's no-undef, and scopecheck.mjs next door - sees a perfectly valid
 * binding and says nothing. Only a tool that opens the target module and reads
 * what it really exports can tell.
 *
 * Rollup does that, which is why `vite build` catches it. Nothing earlier in
 * the chain does, so a wrong import name runs in dev and dies at build time,
 * usually minutes later and often in a file you were not editing.
 *
 * Three of these were written in a single session:
 *
 *   import { IconTransferUI } from './icons'   // never existed
 *   import { IconArrowDown } from './icons'    // a LOCAL fn in two other files
 *   import { Skeleton } from './ui/Skeleton'   // it is the default export
 *
 * ── What it checks ──
 *
 * Relative and `@/` imports that resolve to a source file under src. Package
 * imports are skipped: resolving them means walking node_modules and reading
 * package.json "exports" maps, which is a lot of surface for a class of bug
 * that npm install already catches.
 *
 * `export … from` and `export * from` are followed, so a barrel file reports
 * against what it really re-exports rather than appearing to export nothing.
 *
 * ── Being quiet is the whole job ──
 *
 * A checker that cries wolf gets removed from the gate, so anything it cannot
 * resolve with certainty is skipped rather than guessed at: unresolvable
 * specifiers, non-JS assets, `import * as ns`, and any module that fails to
 * parse. It reports a name only when it has read the target and the name is
 * definitively not there.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'

import { parseSource, runAlone } from './runner.mjs'
import { SOURCE_EXTS, SRC, candidatesFor, localBase } from './source.mjs'

const ROOT = join(SRC, '..')
const JS = new Set(SOURCE_EXTS)

/**
 * What one module exports and imports, as plain names and line numbers.
 *
 * Read once from the file's syntax tree and kept instead of it: a module is
 * asked about by every file that imports it, and holding all the trees until
 * the last file has been read would take over a gigabyte.
 */
function shapeOf(ast) {
  const names = new Set()
  const stars = []
  const imports = []

  for (const node of ast.program.body) {
    switch (node.type) {
      case 'ImportDeclaration':
        imports.push({
          from: node.source.value,
          wants: node.specifiers
            // `import * as ns` takes the whole module - nothing to be wrong about.
            .filter(s => s.type !== 'ImportNamespaceSpecifier')
            .map(s => ({
              name: s.type === 'ImportDefaultSpecifier' ? 'default' : (s.imported.name ?? s.imported.value),
              line: s.loc?.start.line ?? node.loc?.start.line,
            })),
        })
        break

      case 'ExportDefaultDeclaration':
        names.add('default')
        break

      case 'ExportNamedDeclaration': {
        // export const x = …  /  export function f() {}  /  export class C {}
        const d = node.declaration
        if (d) {
          if (d.type === 'VariableDeclaration') {
            for (const decl of d.declarations) collectPattern(decl.id, names)
          } else if (d.id) {
            names.add(d.id.name)
          }
        }
        // export { a, b as c }  /  export { x } from './y'
        for (const s of node.specifiers ?? []) {
          names.add(s.exported.name ?? s.exported.value)
        }
        break
      }

      case 'ExportAllDeclaration':
        // export * from './y' - followed when somebody asks (exportsOf).
        stars.push(node.source.value)
        break

      default:
        break
    }
  }
  return { names, stars, imports }
}

/** `export const { a, b } = …` and `export const [x] = …` are real exports. */
function collectPattern(id, out) {
  if (!id) return
  if (id.type === 'Identifier') out.add(id.name)
  else if (id.type === 'ObjectPattern') {
    for (const p of id.properties) {
      if (p.type === 'RestElement') collectPattern(p.argument, out)
      else collectPattern(p.value, out)
    }
  } else if (id.type === 'ArrayPattern') {
    for (const el of id.elements) collectPattern(el, out)
  } else if (id.type === 'AssignmentPattern') collectPattern(id.left, out)
  else if (id.type === 'RestElement') collectPattern(id.argument, out)
}

/** A short hint, because "not exported" without the alternatives means going
 *  to look at the file anyway. Case-insensitive first, then anything. */
function suggest(wanted, available) {
  const lower = wanted.toLowerCase()
  const near = [...available].filter(
    n => n.toLowerCase() === lower || n.toLowerCase().includes(lower) || lower.includes(n.toLowerCase()),
  )
  const list = near.length ? near : [...available]
  const shown = list.slice(0, 6).join(', ')
  return list.length > 6 ? `${shown}, …` : shown || 'nothing'
}

function create(say) {
  /** Absolute path -> its shape, or null when it does not parse. */
  const shapes = new Map()
  /** Files in the order they were read, so problems come out in that order. */
  const read = []
  const landed = new Map()
  const known = new Map()

  /**
   * Where a relative specifier actually lands, or null.
   *
   * Vite resolves extensionless imports itself, so the source says './icons' and
   * the file is 'icons.jsx'. Directory imports fall back to index, the same
   * order Vite uses.
   */
  function resolveSpecifier(fromFile, spec) {
    // './styles.css?inline' and friends - the query is not part of the path, and
    // a non-JS asset has no exports to check anyway. '@/x' is src/x.
    const base = localBase(fromFile, spec)
    if (!base) return null
    if (!landed.has(base)) {
      const at = candidatesFor(base, join).find(c => existsSync(c) && statSync(c).isFile() && JS.has(extname(c)))
      landed.set(base, at ?? null)
    }
    return landed.get(base)
  }

  /** A module's shape. One that was not in the list (a run over a few files) is read now. */
  function shape(file) {
    if (!shapes.has(file)) {
      let made = null
      try {
        made = shapeOf(parseSource(file, readFileSync(file, 'utf8')))
      } catch {
        // Its own problem, reported when it is checked. Nothing is judged against it.
      }
      shapes.set(file, made)
    }
    return shapes.get(file)
  }

  /**
   * Every name a module exports, following re-exports.
   *
   * `seen` breaks cycles: two modules that re-export from each other is legal
   * and would otherwise recurse forever. Returns null when the module cannot be
   * parsed or a star re-export leaves the set incomplete - null means "do not
   * judge imports against this", which is how the checker stays quiet rather
   * than guessing.
   */
  function exportsOf(file, seen = new Set()) {
    if (known.has(file)) return known.get(file)
    if (seen.has(file)) return new Set() // cycle: contributes nothing, not unknown
    seen.add(file)

    const made = shape(file)
    let names = made && new Set(made.names)
    for (const from of made?.stars ?? []) {
      // Follow it, or give up honestly.
      const target = resolveSpecifier(file, from)
      const inner = target ? exportsOf(target, seen) : null
      if (!inner) {
        names = null
        break
      }
      for (const n of inner) names.add(n)
    }
    known.set(file, names)
    return names
  }

  return {
    file({ file, ast }) {
      const full = resolve(ROOT, file)
      shapes.set(full, shapeOf(ast))
      read.push(full)
    },

    // Judged once every file has been read, so no module is parsed a second
    // time just because something imports it.
    end() {
      for (const file of read) {
        for (const { from, wants } of shapes.get(file).imports) {
          const target = resolveSpecifier(file, from)
          if (!target) continue // package, or a non-JS asset

          const available = exportsOf(target)
          if (!available) continue // unparseable, or an opaque star

          for (const { name, line } of wants) {
            if (available.has(name)) continue
            const what = name === 'default' ? 'has no default export' : `does not export '${name}'`
            say(
              `IMPORT   ${relative(ROOT, file)}:${line}  ${from} ${what}` + `  (exports: ${suggest(name, available)})`,
            )
          }
        }
      }
    },
  }
}

export const importcheck = {
  name: 'importcheck',
  ok: 'OK - every import resolves to a real export',
  create,
}

runAlone(importcheck, import.meta.url)
