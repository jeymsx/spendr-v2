/**
 * Reports UI written by hand where a primitive already exists.
 *
 * ── Why this is a checker and not a style guide ──
 *
 * Every consistency pass in this repo so far has been archaeology: count the
 * recipes, pick the one that wins, rewrite the other fifty-four. 89 buttons in
 * 55 recipes. 43 icon buttons, ten with no accessible name. 28 hand-rolled
 * sheets. 65 captions in 19 recipes. 46 hairlines in 16.
 *
 * None of that was anyone being careless. It is what happens when the only
 * thing standing between a new screen and the fifty-fifth recipe is whether
 * someone remembers. Cleanup without a ratchet is a treadmill, so these are
 * the rules that turn "we agreed on this" into a build failure. Rules 7 to
 * 11 (motion, presses, spinners) also read the primitives in shared/ui.
 *
 * ── Escape hatch ──
 *
 * A deviation is sometimes right. Put `design-ok: <reason>` in a comment on
 * the offending line or within the eight lines above it, and the rule steps
 * aside - with the reason recorded next to the code rather than in someone's
 * memory. A rule with no escape gets deleted the first time it is wrong; a
 * rule whose exceptions are all written down stays.
 *
 * Waived today, and every one of them is genuinely not a sheet: the confetti
 * layer (decoration, pointer-events-none), the quick-log overlay (positioned
 * against the visual viewport, which Sheet does not do), the QR lightbox (no
 * panel - a tap anywhere closes it), the badge card (centred, and Sheet docks
 * to the bottom) and Onboarding's two dialogs (Sheet's panel is theme-aware
 * and that screen is dark whatever the theme, so a Sheet there would be white
 * on black in light mode).
 *
 * ── It gates ──
 *
 * This ran as `npm run design` on its own for a while, deliberately, because
 * 18 real problems remained and a check that fails on a clean tree gets
 * switched off rather than fixed.
 *
 * Fifteen of them were one missing idea: #0d1117, #111820 and #1a2130 are the
 * page ground, the panel and the lifted surface, and none of them had a name -
 * so every call site spelled a light/dark pair by hand. They are `bg-page`,
 * `bg-panel` and `bg-lifted` now, defined in index.css. Of the other three,
 * WhatsNewModal really was a twenty-ninth hand-rolled sheet and became one;
 * the two Onboarding dialogs are waived above.
 *
 * It is in CHECKERS in check.mjs now, so `npm run check` fails on new drift.
 *
 * Rules 7 and 8 are about motion: a curve or a duration typed by hand where a
 * named one exists. They read every source file and the stylesheets too,
 * because most of the app's motion lives in index.css and shared/ui.
 *
 * Rules 12 and 13 are about named things rather than primitives, and run on the
 * desktop layer too: a `.cat-tile` outside CategoryTile, and a colour that
 * shared/lib/tones.ts names (money in, money out, the caveat amber, the
 * fallback grey, the default accent) typed as a hex in a component.
 *
 * Rules 14 to 20 came out of the December 2026 pass over every screen, one for
 * each thing that had drifted into several looks and was settled into one:
 * corners, disabled opacities, scrims, segmented controls, cards in sheets,
 * chevrons and white on the accent. Rule 21 is about words: an error that
 * says it failed and stops there.
 *
 * Rules 22 to 27 are the parts that had no primitive until later that month:
 * list rows (35 by hand, no two features alike), tags, words you press, filled
 * buttons, step dots, and the shadows and edges of a card.
 *
 *   npm run design
 *   node scripts/designcheck.mjs src/features/budget/components/Budget.tsx
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parse } from '@babel/parser'
import _traverse from '@babel/traverse'

import { pluginsFor, JSX_FILE, SOURCE_FILE, TEST_FILE } from './source.mjs'

const traverse = _traverse.default ?? _traverse

/* Takes file paths, the way the other checkers do so check.mjs can pass its
   one collected list - and collects src/** itself when run bare, so
   `npm run design` needs no shell glob (cmd.exe has no $(...), and a glob
   blows the Windows command-line length limit once src grows). */
function collect(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) collect(full, out)
    else if (SOURCE_FILE.test(name) || /\.css$/.test(name)) out.push(full)
  }
  return out
}

const HERE = dirname(fileURLToPath(import.meta.url))
const files = process.argv.length > 2 ? process.argv.slice(2) : collect(join(HERE, '..', '..', 'src'))
let problems = 0

/** The primitives themselves are allowed to spell things out - they are where
 *  the spelling lives. Same for the desktop layer, which has its own idiom,
 *  and for tests, which assert on raw markup on purpose. */
const EXEMPT_PATH =
  /[\\/]shared[\\/]ui[\\/]|(?:^|[\\/])src[\\/]app[\\/]desktop[\\/]|[\\/]features[\\/][^\\/]+[\\/]components[\\/]desktop[\\/]|\.test\.(tsx?|jsx?)$/

/** Where the press classes are defined and every press primitive lives. A
 *  hand `active:scale-*` is allowed here and nowhere else; the computer's own
 *  primitives in ui/desktop answer a mouse with hover and are left out. */
const UI_PATH = /[\\/]shared[\\/]ui[\\/](?!desktop[\\/])/

/** The two rules about named things - the category tile and the semantic
 *  colours - hold on the desktop layer too, because that is where copies of
 *  them drifted. Only the primitives that spell them, tests, and Wrapped
 *  (which DESIGN.md gives a palette of its own) are exempt. */
const NAMED_EXEMPT_PATH = /\.test\.(tsx?|jsx?)$|[\\/]features[\\/]recap[\\/]/
const TILE_HOME =
  /[\\/]features[\\/]categories[\\/]components[\\/]CategoryTile\.tsx$|[\\/]shared[\\/]ui[\\/]desktop[\\/]Display\.tsx$/

/** The colours shared/lib/tones.ts names, by the name to import instead.
 *  #22c55e is there because it was money in's second green: one typed again
 *  would be the drift starting over. */
const NAMED_HEX = {
  '#64748b': 'CATEGORY_FALLBACK',
  '#94a3b8': 'QUIET',
  '#2d9dff': 'DEFAULT_ACCENT',
  '#10b981': 'MONEY_IN',
  '#22c55e': 'MONEY_IN',
  '#ef4444': 'MONEY_OUT',
  '#f59e0b': 'CAVEAT',
}

/** An SVG chevron pointing right, in the ways it has been drawn by hand. */
const CHEVRON = /^(?:9 18 15 12 9 6|9 6 15 12 9 18|m9 18 6-6-6-6|m9 6 6 6-6 6)$/i
/** Where the icons are drawn. */
const ICONS_HOME = /[\\/]Icons\.tsx$/
/** Words an error may not open with or stop at. "Could not save it" is half of
 *  one: it needs what to do next. */
const EMPTY_ERROR =
  /^(?:failed\b|something went wrong|an? (?:unknown )?error|oops|invalid\b)|\bfailed\.?$|^could not [^.]*\.?$/i

const norm = p => p.replace(/\\/g, '/')

function report(file, line, rule, msg) {
  problems++
  console.log(`DESIGN ${norm(file)}:${line}  [${rule}] ${msg}`)
}

/**
 * Rule 7 in a stylesheet: a cubic-bezier() is allowed only where it defines a
 * custom property (`--ease-out: cubic-bezier(...)`), which is what the token
 * block in index.css is. Anywhere else it is a curve typed by hand. Waived
 * the same way as in a component, with `design-ok:` on the line or the eight
 * above it.
 */
function checkCssMotion(file) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((text, i) => {
    if (!text.includes('cubic-bezier(')) return
    if (/^\s*--[\w-]+\s*:/.test(text)) return
    for (let j = i; j >= 0 && j > i - 9; j--) {
      if (/design-ok:/.test(lines[j])) return
    }
    report(file, i + 1, 'raw-curve', 'cubic-bezier() outside the token block - use var(--ease-...)')
  })
}

/** Every className string this element carries, flattened. */
function classNamesOf(node) {
  const out = []
  for (const attr of node.attributes ?? []) {
    if (attr.type !== 'JSXAttribute' || attr.name?.name !== 'className') continue
    const v = attr.value
    if (!v) continue
    if (v.type === 'StringLiteral') out.push(v.value)
    else if (v.type === 'JSXExpressionContainer') {
      // Template literals, arrays joined, cx(...) - collect every string in
      // there rather than trying to evaluate it.
      walkStrings(v.expression, out)
    }
  }
  return out
}

function walkStrings(node, out) {
  if (!node || typeof node !== 'object') return
  if (node.type === 'StringLiteral') {
    out.push(node.value)
    return
  }
  if (node.type === 'TemplateLiteral') {
    for (const q of node.quasis) out.push(q.value.cooked ?? '')
  }
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'type') continue
    const v = node[key]
    if (Array.isArray(v)) v.forEach(n => walkStrings(n, out))
    else if (v && typeof v === 'object' && v.type) walkStrings(v, out)
  }
}

/** The sentences a message could be: each branch of it, a template as one
 *  piece with its blanks filled in. */
function spoken(node, out) {
  if (!node || typeof node !== 'object') return
  if (node.type === 'StringLiteral') out.push(node.value)
  else if (node.type === 'TemplateLiteral') out.push(node.quasis.map(q => q.value.cooked ?? '').join('it'))
  else if (node.type === 'ConditionalExpression') [node.consequent, node.alternate].forEach(n => spoken(n, out))
  else if (node.type === 'LogicalExpression') [node.left, node.right].forEach(n => spoken(n, out))
}

/** Whether the className expression names an identifier matching `re` -
 *  Button and IconButton keep their press in a `PRESS` constant, which the
 *  string walk above cannot see into. */
function namesIdentifier(node, re) {
  let found = false
  const walk = n => {
    if (found || !n || typeof n !== 'object') return
    if (n.type === 'Identifier' && re.test(n.name)) {
      found = true
      return
    }
    for (const key of Object.keys(n)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'type') continue
      const v = n[key]
      if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object' && v.type) walk(v)
    }
  }
  for (const attr of node.attributes ?? []) {
    if (attr.type === 'JSXAttribute' && attr.name?.name === 'className') walk(attr.value)
  }
  return found
}

function attrValue(node, name) {
  const a = (node.attributes ?? []).find(x => x.type === 'JSXAttribute' && x.name?.name === name)
  return a?.value?.type === 'StringLiteral' ? a.value.value : undefined
}

function hasAttr(node, name) {
  return (node.attributes ?? []).some(a => a.type === 'JSXAttribute' && a.name?.name === name)
}

/** Any descendant that could render words: literal text, or an expression
 *  that is not an icon component. An expression is assumed to be text unless
 *  it is plainly a glyph, because the cost of missing a real unlabelled
 *  button is higher than the cost of letting one through. */
function hasTextInside(el) {
  for (const c of el.children ?? []) {
    if (c.type === 'JSXText' && c.value.trim()) return true
    if (c.type === 'JSXExpressionContainer') {
      const e = c.expression
      if (e.type === 'JSXEmptyExpression') continue
      // `{icon}` / `{o.icon}` / `{<IconX />}` are glyphs, not words.
      const named = e.type === 'Identifier' ? e.name : e.type === 'MemberExpression' ? (e.property?.name ?? '') : ''
      if (/^(icon|glyph|mark)$/i.test(named)) continue
      if (e.type === 'JSXElement') continue
      return true
    }
    if (c.type === 'JSXElement') {
      const t = tagNameOf(c.openingElement)
      if (t === 'svg' || /^Icon/.test(t)) continue
      if (hasTextInside(c)) return true
    }
  }
  return false
}

/** Any descendant that is a glyph. */
function hasGlyphInside(el) {
  for (const c of el.children ?? []) {
    if (c.type !== 'JSXElement') continue
    const t = tagNameOf(c.openingElement)
    if (t === 'svg' || /^Icon/.test(t)) return true
    if (hasGlyphInside(c)) return true
  }
  return false
}

function tagNameOf(node) {
  const n = node.name
  if (!n) return ''
  if (n.type === 'JSXIdentifier') return n.name
  if (n.type === 'JSXMemberExpression') return n.property?.name ?? ''
  return ''
}

/** The spinner is the one rule the desktop layer and the other primitives
 *  are held to as well: a turning ring looks the same on both, so only
 *  Spinner itself (and tests, which assert on its markup) may spell it. */
const SPIN_EXEMPT = /[\\/]shared[\\/]ui[\\/]Spinner\.tsx$|\.test\.(tsx?|jsx?)$/

for (const file of files) {
  if (TEST_FILE.test(file)) continue
  if (/\.css$/.test(file)) {
    checkCssMotion(file)
    continue
  }
  // The motion rules (7 and 8) reach every source file, the primitives and
  // the desktop included: a token is as easy to use there as anywhere, and
  // shared/ui is where most of the motion lives. The other rules keep to
  // JSX outside the primitives.
  const uiRules = !EXEMPT_PATH.test(file) && JSX_FILE.test(file)
  if (!uiRules && !SOURCE_FILE.test(file)) continue
  // The press rules (9 and 10) reach the primitives and the desktop layer
  // too: those are exactly the files they are about.
  const exempt = EXEMPT_PATH.test(file)
  const inUi = UI_PATH.test(file)
  // The named-thing rules (12 and 13) hold on the desktop layer too, but
  // only in JSX: tones.ts itself is where the colours are spelled.
  const namedRules = JSX_FILE.test(file) && !NAMED_EXEMPT_PATH.test(file)

  const src = readFileSync(file, 'utf8')
  const lines = src.split('\n')

  /**
   * `design-ok:` on this line, or anywhere in the comment block directly
   * above it, waives every rule here.
   *
   * The block matters: a waiver worth writing is a sentence or two, and the
   * reason usually reads better before the marker than after. Scanning only
   * one line up meant a three-line explanation silently failed to waive
   * anything, which is the worst of both - the note is there and the rule
   * still fires.
   */
  const waived = line => {
    // Eight lines, not one. A waiver worth writing is a sentence or two, and
    // the marker reads best at the start of it - so a three-line explanation
    // put `design-ok:` three lines above the code it waives. Matching only
    // the line above gave the worst of both: the note is there, written and
    // committed, and the rule fires anyway.
    for (let i = line - 1; i >= 0 && i > line - 9; i--) {
      if (/design-ok:/.test(lines[i] ?? '')) return true
    }
    return false
  }

  let ast
  try {
    ast = parse(src, {
      sourceType: 'module',
      plugins: pluginsFor(file),
    })
  } catch (e) {
    problems++
    console.log(`PARSE  ${norm(file)}  ${e.message}`)
    continue
  }

  // ── 7. A curve typed by hand ──────────────────────────────────────────
  // Twenty-two cubic-bezier() literals sat in index.css beside the three that
  // had names, nine of them --ease-out spelled out again. The curves are
  // named in index.css and exported from shared/ui/motion.ts (with array
  // forms for Motion), which is the one file allowed to spell one.
  //
  // ── 8. A duration typed by hand ───────────────────────────────────────
  // 61 Tailwind duration-NNN classes in six values, and a dozen inline
  // `transition: 'transform 0.3s ...'` strings, with no name for any of them.
  // The durations are tokens now: duration-quick, duration-base and the rest
  // in a className, var(--dur-base) in a style, DUR_BASE in script.
  const curveOk = /[\\/]shared[\\/]ui[\\/]motion\.ts$/.test(file)
  const lineAt = (node, text, index) => (node.loc?.start.line ?? 0) + (text.slice(0, index).match(/\n/g)?.length ?? 0)
  const checkText = (node, text) => {
    const cls = /(?:^|[\s'"`:])(duration-\d+)\b/.exec(text)
    if (cls) {
      const line = lineAt(node, text, cls.index)
      if (!waived(line)) {
        report(file, line, 'raw-duration', `${cls[1]} - use a named duration (duration-quick, duration-base ...)`)
      }
    }
    const curve = text.indexOf('cubic-bezier(')
    if (curve >= 0 && !curveOk) {
      const line = lineAt(node, text, curve)
      if (!waived(line)) report(file, line, 'raw-curve', 'cubic-bezier() typed by hand - use a curve from ui/motion.ts')
    }
  }
  const MOTION_KEYS = new Set(['transition', 'animation', 'transitionDuration', 'animationDuration'])
  const keyName = k => (k?.type === 'Identifier' ? k.name : k?.type === 'StringLiteral' ? k.value : '')
  const checkTiming = (key, value) => {
    if (!MOTION_KEYS.has(key) || !value) return
    const text =
      value.type === 'StringLiteral'
        ? value.value
        : value.type === 'TemplateLiteral'
          ? value.quasis.map(q => q.value.cooked ?? '').join('${}')
          : ''
    // A number with its unit, in the literal text itself. `${p.duration}s`,
    // a duration worked out per particle, is data and passes.
    const raw = /(?:^|[\s(,])(\d*\.?\d+m?s)\b/.exec(text)
    if (!raw) return
    const line = value.loc?.start.line ?? 0
    if (!waived(line)) {
      report(file, line, 'raw-duration', `${key}: '${raw[1]}' - use var(--dur-...) or a class, or waive with a reason`)
    }
  }

  /** A string that is exactly one of the named colours, and nothing else. */
  const namedHex = (value, line) => {
    const name = NAMED_HEX[value.trim().toLowerCase()]
    if (!name || waived(line)) return
    report(file, line, 'named-colour', `${value} is ${name} - import it from @/shared/lib/tones`)
  }

  traverse(ast, {
    // ── 12. A named colour, typed by hand ───────────────────────────────
    // Money in was two greens because '#22c55e' and '#10b981' were each typed
    // in a dozen places and nobody could see both at once. A whole string
    // only: a gradient or an rgba() that happens to contain the digits is a
    // drawing, not the colour.
    StringLiteral(path) {
      checkText(path.node, path.node.value)
      if (!namedRules || path.parent.type === 'ImportDeclaration') return
      namedHex(path.node.value, path.node.loc?.start.line ?? 0)
    },
    TemplateLiteral(path) {
      if (!namedRules || path.node.expressions.length) return
      namedHex(path.node.quasis[0]?.value.cooked ?? '', path.node.loc?.start.line ?? 0)
    },
    TemplateElement(path) {
      checkText(path.node, path.node.value.raw)
    },
    ObjectProperty(path) {
      checkTiming(keyName(path.node.key), path.node.value)
    },
    // ── 21. An error with nothing in it ─────────────────────────────────
    // "Setup failed" leaves someone looking at the same screen with no idea
    // what to do. Say what could not be done, then what to try.
    CallExpression(path) {
      const { callee, arguments: args } = path.node
      if (callee.type !== 'Identifier' || !/^(showToast|toast)$/.test(callee.name)) return
      const said = []
      spoken(args[0], said)
      const line = path.node.loc?.start.line ?? 0
      for (const text of said) {
        if (!EMPTY_ERROR.test(text.trim()) || waived(line)) continue
        report(file, line, 'empty-error', `"${text}" - say what could not be done and what to try next`)
      }
    },
    AssignmentExpression(path) {
      const left = path.node.left
      if (left.type === 'MemberExpression') checkTiming(keyName(left.property), path.node.right)
    },
    JSXOpeningElement(path) {
      if (!JSX_FILE.test(file)) return
      const node = path.node
      const tag = tagNameOf(node)
      const line = node.loc?.start.line ?? 0
      if (waived(line)) return
      const classes = classNamesOf(node).join(' ')

      // ── 9. A press written by hand ──────────────────────────────────────
      // Thirty-odd controls once wrote their own `active:scale-*`: ten values
      // from 0.86 to 0.99, the same 75-150ms in and out. The shared classes in
      // index.css (.press, .press-chip, .press-icon, .press-fade, .press-grab)
      // are quick in and slow out, and are the only place a press scale lives.
      if (!inUi && /\bactive:scale-/.test(classes)) {
        report(
          file,
          line,
          'press-scale',
          'hand-written active:scale-* - use .press, .press-chip, .press-icon or .press-grab (DESIGN.md, Motion)',
        )
      }

      // ── 10. A primitive's control that does not answer a press ──────────
      // Every control built from a primitive inherits its press, so a
      // primitive without one spreads that silence to every screen using it.
      if (inUi && (tag === 'button' || attrValue(node, 'role') === 'button')) {
        const pressed = /\b(press|row-press)\b/.test(classes) || namesIdentifier(node, /^(?:PRESS|chipLook)$/)
        if (!pressed) {
          report(
            file,
            line,
            'press-missing',
            'a tappable element in a primitive with no press class - add .press (or press-fade, press-icon, press-chip), or waive with a reason',
          )
        }
      }

      // ── 11. A spinner, written by hand ──────────────────────────────────
      // 24 rings in six sizes and nine colourings became <Spinner>. An icon
      // that turns on its own (the sync arrows) is <Spin>.
      if (/\banimate-spin\b/.test(classes) && !SPIN_EXEMPT.test(file)) {
        report(file, line, 'spinner', 'hand-rolled spinner - use <Spinner> (a ring) or <Spin> (an icon that turns)')
      }
      // ── 13. A category tile, written by hand ────────────────────────────
      // Nineteen of them, in four sizes, each with its own copy of the
      // fallback grey. <CategoryTile size={…}> has the sizes and the grey.
      if (namedRules && !TILE_HOME.test(file) && /(?:^|\s)cat-tile(?:\s|$)/.test(classes)) {
        report(file, line, 'cat-tile', 'hand-rolled category tile - use <CategoryTile> from features/categories')
      }

      // ── 14. A corner in pixels ──────────────────────────────────────────
      // Ten radii from 8 to 30px sat between the four that have names.
      const corner = classes.match(/\brounded(?:-[a-z]{1,2})?-\[[0-9.]+(?:px|rem)\]/)
      if (corner && !NAMED_EXEMPT_PATH.test(file)) {
        report(file, line, 'radius', `${corner[0]} - use rounded-xl, 2xl, 3xl or full (DESIGN.md, Colour and shape)`)
      }

      // ── 15. A disabled look of its own ──────────────────────────────────
      const off = classes.match(/\b(?:aria-)?disabled:opacity-(\d+)\b/)
      if (off && !['0', '40', '60'].includes(off[1])) {
        report(file, line, 'disabled', `${off[0]} - 40 for cannot be used, 60 for busy`)
      }

      // ── 16. A scrim mixed by hand ───────────────────────────────────────
      if (/\binset-0\b/.test(classes) && /\bbg-(?:black\/|\[rgba)/.test(classes) && !/\brounded-/.test(classes)) {
        report(file, line, 'scrim', 'a scrim mixed by hand - use bg-(--scrim), or -soft, -photo or -frost')
      }

      // ── 17. White on the accent ─────────────────────────────────────────
      // Graphite is a pale grey at night, and white on it cannot be read.
      if (/(?:^|\s)bg-primary(?:\s|$)/.test(classes) && /(?:^|\s)text-white(?:\s|$)/.test(classes)) {
        report(file, line, 'on-accent', 'text-white on bg-primary - use text-on-primary, which follows the accent')
      }

      if (exempt) return

      // ── 18. Another segmented control ───────────────────────────────────
      if (attrValue(node, 'role') === 'tablist') {
        report(file, line, 'segmented', 'a set of tabs by hand - use <Segmented>, <RangePills> or <Chip>')
      }

      // ── 19. A card inside a sheet ───────────────────────────────────────
      // The sheet is the card; a box in it draws every edge twice. Recessed
      // groups of fields are fine.
      if (tag === 'Card' && !/^(?:recessed|none)$/.test(attrValue(node, 'surface') ?? '')) {
        const inSheet = path.findParent(p => p.isJSXElement() && tagNameOf(p.node.openingElement) === 'Sheet')
        if (inSheet) report(file, line, 'card-in-sheet', '<Card> inside <Sheet> - use <SheetList>, or a recessed Card')
      }

      // ── 20. A chevron drawn by hand ─────────────────────────────────────
      if (!ICONS_HOME.test(file)) {
        const drawn = attrValue(node, 'd') ?? attrValue(node, 'points')
        if (drawn && CHEVRON.test(drawn.trim())) {
          report(file, line, 'chevron', 'a chevron drawn by hand - use <RowChevron>, or IconChevronRight in a control')
        }
      }

      // Wrapped has a look of its own (DESIGN.md), so these leave it alone.
      const has = re => !NAMED_EXEMPT_PATH.test(file) && re.test(classes)
      const pressable = tag === 'button' || tag === 'Link' || tag === 'NavLink'

      // ── 22. A list row, written by hand ─────────────────────────────────
      // Names at 13, 14 or 15px, rows of one shape at 60 to 82px, and half of
      // them silent under a thumb. <ListRow> has two heights and every state.
      if (
        pressable &&
        has(/\bw-full\b/) &&
        has(/\btext-left\b/) &&
        has(/\b(?:flex|px-\d)/) &&
        !has(/\bjustify-center\b|\brounded-(?:2xl|3xl|full)\b/)
      ) {
        report(file, line, 'row', 'a list row by hand - use <ListRow>, which has the heights and the states')
      }

      // ── 23. A tag, written by hand ──────────────────────────────────────
      // 22 of these in nine paddings, 16 to 24px tall.
      if (
        /^(?:span|p|div)$/.test(tag) &&
        has(/\brounded-full\b/) &&
        has(/\btext-(?:10|11|12|xs)\b/) &&
        has(/\bfont-(?:semibold|bold|medium)\b/) &&
        has(/(?:^|\s)px-/) &&
        has(/\bbg-/)
      ) {
        report(file, line, 'tag', 'a tag by hand - use <Tag>, or <Count> for a number on a corner')
      }

      // ── 24. Words you press, written by hand ────────────────────────────
      // Bare coloured words: some dimmed under a thumb, some did nothing, and
      // few were 44px to touch.
      if (
        tag === 'button' &&
        has(/\bfont-(?:semibold|medium|bold)\b|\bunderline\b/) &&
        has(/\btext-primary\b|\baccent-ink\b|\btext-red-\d|\bunderline\b/) &&
        !has(/(?:^|\s)bg-|(?:^|\s)border|\bw-full\b|(?:^|\s)w-\d|\brounded-/)
      ) {
        report(file, line, 'text-button', 'words you press, by hand - use <TextButton>')
      }

      // ── 25. A filled button, written by hand ────────────────────────────
      if (
        tag === 'button' &&
        has(/(?:^|\s)px-/) &&
        has(/\bfont-(?:semibold|bold)\b/) &&
        has(/(?:^|\s)bg-(?:primary|red-\d+|slate-100)(?:\s|$|\/)/) &&
        has(/\brounded-(?:full|xl|2xl)\b/)
      ) {
        report(file, line, 'button', 'a button by hand - use <Button>, or <Chip> for one that stays on')
      }

      // ── 26. Step dots, written by hand ──────────────────────────────────
      // Four sets, in three sizes. A dot that grows into a pill as you go is
      // the giveaway, and it is a width being animated.
      if (has(/\brounded-full\b/) && has(/\bh-(?:1|1\.5|2)\b/) && has(/\bw-[1-3](?:\.5)?\b/) && has(/\bw-(?:[4-8])\b/)) {
        report(file, line, 'step-dots', 'step dots by hand - use <StepBar>')
      }

      // ── 27. A card with a shadow, or an edge of its own ─────────────────
      // By day a card is its 1px edge. A shadow is for what floats: a menu, a
      // sheet, a thing being dragged.
      const surface = has(/(?:^|\s)bg-white(?:\s|$)/) && has(/\brounded-(?:xl|2xl|3xl|full)\b/)
      if (surface && has(/(?:^|\s)shadow(?:-(?!none)\S+)?(?=\s|$)/)) {
        report(file, line, 'card-shadow', 'a shadow on a surface - an edge says where it is: border border-edge')
      }
      if (surface && has(/(?:^|\s)border-slate-(?:100|200)/)) {
        report(file, line, 'card-edge', "a surface's edge by hand - use border-edge, which follows the look")
      }

      // ── 1. A new bottom sheet, written by hand ──────────────────────────
      // 28 of these were migrated onto <Sheet>. A fresh `fixed inset-0` with
      // a z-index is the twenty-ninth starting.
      if (/\bfixed\b/.test(classes) && /\binset-0\b/.test(classes) && /\bz-\[?\d/.test(classes)) {
        report(file, line, 'overlay', 'hand-rolled full-screen overlay - use <Sheet>, or waive with a reason')
      }

      // ── 2. A hairline, written by hand ──────────────────────────────────
      if (/\bh-px\b/.test(classes) && /\bbg-/.test(classes)) {
        report(file, line, 'divider', 'hand-rolled hairline - use <Divider>')
      }

      // ── 3. A colour that will not follow the accent preset ──────────────
      // Only arbitrary Tailwind values: `bg-[#0d1117]`. An inline style fed
      // from data - a category's colour, a brand gradient - is data, not a
      // design decision, and is left alone.
      const hex = classes.match(/\b(?:bg|text|border|from|to|via|ring|shadow|fill|stroke)-\[#[0-9a-fA-F]{3,8}\]/g)
      if (hex) {
        report(file, line, 'raw-colour', `${hex[0]} - a literal colour cannot follow the accent preset or the theme`)
      }

      // ── 4. An icon-only control with no name ────────────────────────────
      // Ten of 43 icon buttons announced themselves as "button" and stopped.
      // <IconButton> made the name required; this catches the raw ones.
      if (
        tag === 'button' &&
        !hasAttr(node, 'aria-label') &&
        !hasAttr(node, 'aria-labelledby') &&
        !hasAttr(node, 'title')
      ) {
        // Descendants, not just direct children. The first version of this
        // rule looked one level down and so read `<button><svg/><span>Add a
        // photo</span></button>` as icon-only - four false positives out of
        // eight, which is how a rule gets deleted. A button is icon-only when
        // NOTHING inside it can produce text.
        if (hasGlyphInside(path.parent) && !hasTextInside(path.parent)) {
          report(
            file,
            line,
            'unlabelled',
            'icon-only <button> with no accessible name - use <IconButton>, whose label is required',
          )
        }
      }

      // ── 5. A font size invented at the call site ────────────────────────
      // 31 distinct `text-[Npx]` values across 434 call sites, alongside 437
      // uses of Tailwind's own scale - because whenever a size fell between
      // two named steps, someone typed the number. The in-between steps are
      // named in tailwind.config.js now (text-10 through text-38) and the set
      // is closed; this is what keeps it closed.
      //
      // An emoji is exempt. `text-[18px]` on an aria-hidden span sizes a
      // glyph inside a fixed box, which is not a type-scale decision and has
      // no business in a type scale. So is the accent preview, which is a
      // scale model of the whole app at 7px and would otherwise drag four
      // sub-10px sizes into the scale.
      const px = classes.match(/\btext-\[[0-9.]+px\]/)
      if (px && !hasAttr(node, 'aria-hidden') && !/SettingsAccent/.test(file)) {
        report(
          file,
          line,
          'type-scale',
          `${px[0]} - the scale is closed; use a named step (text-10 … text-38) or aria-hidden it if it sizes a glyph`,
        )
      }

      // ── 6. Inline geometry on a Sheet ───────────────────────────────────
      // index.css restyles .sheet-panel into a centred desktop modal at
      // specificity (0,2,1); an inline style beats any stylesheet. This broke
      // the entire desktop UI once.
      if (tag === 'Sheet' && hasAttr(node, 'style')) {
        report(
          file,
          line,
          'sheet-style',
          'inline style on <Sheet> - it beats the desktop stylesheet; use the maxHeight prop or a class',
        )
      }
    },
  })
}

if (problems) {
  console.log(`\n${problems} problem(s) across ${files.length} files`)
  process.exit(1)
} else {
  console.log(`OK - no hand-rolled UI where a primitive exists, across ${files.length} files`)
}
