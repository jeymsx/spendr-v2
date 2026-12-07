/**
 * What the AST checkers share about source files: which ones they read, and
 * how Babel has to be told to parse each.
 *
 * The app is TypeScript, apart from the yearly Wrapped, which stays
 * JavaScript for now. A `.ts` file is parsed without the jsx plugin because
 * the two disagree about `<T>value`, the old cast syntax: in a .ts file it is
 * a cast, and in a .tsx file it would be an element.
 */
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** src/, which `@/` stands for (tsconfig.json paths, vite.config.ts alias). */
export const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src')

/** Every extension a module under src can have. */
export const SOURCE_EXTS = ['.ts', '.tsx', '.js', '.jsx', '.mjs']

/** Matches a source file by name. */
export const SOURCE_FILE = /\.(tsx?|jsx?|mjs)$/

/** Matches a file that can hold JSX. */
export const JSX_FILE = /\.(tsx|jsx)$/

/** Matches a test file, whatever its language. */
export const TEST_FILE = /\.test\.(tsx?|jsx?)$/

const COMMON = ['classProperties', 'optionalChaining', 'nullishCoalescingOperator', 'dynamicImport']

/**
 * The Babel parser plugins for one file.
 *
 * @param {string} file
 * @returns {import('@babel/parser').ParserPlugin[]}
 */
export function pluginsFor(file) {
  const ext = extname(file)
  if (ext === '.ts') return ['typescript', ...COMMON]
  if (ext === '.tsx') return ['typescript', 'jsx', ...COMMON]
  return ['jsx', ...COMMON]
}

/**
 * Where an extensionless relative import can land, in the order Vite tries:
 * the path itself, each extension, then an index file in a folder of that name.
 *
 * @param {string} base  the import resolved against the importing file's folder
 * @param {(...parts: string[]) => string} join
 * @returns {string[]}
 */
export function candidatesFor(base, join) {
  return [
    base,
    ...SOURCE_EXTS.map(ext => `${base}${ext}`),
    ...SOURCE_EXTS.filter(ext => ext !== '.mjs').map(ext => join(base, `index${ext}`)),
  ]
}

/**
 * The path a local specifier points at, before extensions are tried, or null
 * for a package. Local means relative ('./x', '../x') or through the `@/`
 * alias for src. Any query ('?raw') is not part of the path.
 *
 * @param {string} fromFile  the importing file
 * @param {string} spec
 * @returns {string | null}
 */
export function localBase(fromFile, spec) {
  const clean = spec.split('?')[0]
  if (clean.startsWith('@/')) return resolve(SRC, clean.slice(2))
  if (clean.startsWith('.')) return resolve(dirname(fromFile), clean)
  return null
}
