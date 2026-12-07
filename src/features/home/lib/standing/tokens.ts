/**
 * The pieces a note's sentences are made of.
 *
 * A sentence is not a string: it has figures that must read first, a
 * category's tile where its name would be, a date as a chip, a bar for how
 * much of the budget is gone. So the composer (compose.ts) builds lists of
 * tokens and says nothing about how they look - the overlay draws them in the
 * page, and the picture of the note (features/home/lib/standing/noteImage.ts) draws
 * the same tokens on a canvas. Plain data, so a note can be tested, compared
 * and kept without a browser.
 *
 * Grey is the context and black is what matters: text is the grey, and
 * everything else is a thing to look at.
 */

export type Tone = 'good' | 'bad' | 'warn' | null

/** Context, in the quiet tone. */
export interface TextTok {
  k: 't'
  v: string
}
/** A figure, or a few words, that matter. */
export interface FigTok {
  k: 'fig'
  v: string
  tone: Tone
}
/** A category: its tile, then its name. */
export interface CatTok {
  k: 'cat'
  name: string
}
/** An account: its card, then its name. */
export interface AcctTok {
  k: 'acct'
  name: string
}
/** A date, as a chip. */
export interface DateTok {
  k: 'date'
  iso: string
  label: string
}
/** How much of a budget is used, against how much of the month has gone; the tone is how that is going. */
export interface PaceTok {
  k: 'pace'
  used: number
  elapsed: number
  tone: Tone
}
/** A thin bar of what a total is made of. */
export interface SplitTok {
  k: 'split'
  parts: Array<{ v: number; color: string }>
}
/** A figure with its colour in front, for reading a split. */
export interface DotFigTok {
  k: 'dotfig'
  v: string
  color: string
}
export interface ArrowTok {
  k: 'arrow'
  dir: 'up' | 'down'
  tone: Tone
}
/** A few days of spending, as a line. */
export interface SparkTok {
  k: 'spark'
  values: number[]
}

export type Token = TextTok | FigTok | CatTok | AcctTok | DateTok | PaceTok | SplitTok | DotFigTok | ArrowTok | SparkTok

/** What a sentence template takes between its strings. */
export type Part = Token | Token[] | string | number | null | undefined | false

export const text = (v: string): TextTok => ({ k: 't', v })
export const fig = (v: string, tone: Tone = null): FigTok => ({ k: 'fig', v, tone })
export const cat = (name: string): CatTok => ({ k: 'cat', name })
export const acct = (name: string): AcctTok => ({ k: 'acct', name })
export const date = (iso: string, label: string): DateTok => ({ k: 'date', iso, label })
export const pace = (used: number, elapsed: number, tone: Tone = null): PaceTok => ({ k: 'pace', used, elapsed, tone })
export const split = (parts: Array<{ v: number; color: string }>): SplitTok => ({ k: 'split', parts })
export const dotfig = (v: string, color: string): DotFigTok => ({ k: 'dotfig', v, color })
export const arrow = (dir: 'up' | 'down', tone: Tone = null): ArrowTok => ({ k: 'arrow', dir, tone })
export const spark = (values: number[]): SparkTok => ({ k: 'spark', values })

/**
 * A sentence from a template: the strings are the grey text, the values are
 * tokens (or lists of them, or nothing - a missing part simply leaves a gap
 * that is closed up).
 *
 * A plain string or number among the values is more grey text: a month's
 * name, a word chosen by the situation.
 */
export function s(strings: TemplateStringsArray, ...vals: Part[]): Token[] {
  const out: Token[] = []
  strings.forEach((str, i) => {
    if (str) out.push(text(str))
    const v = vals[i]
    if (v === null || v === undefined || v === false) return
    if (typeof v === 'string' || typeof v === 'number') out.push(text(String(v)))
    else if (Array.isArray(v)) out.push(...v)
    else out.push(v)
  })
  return tidy(out)
}

/**
 * Neighbouring text joined and the spaces around nothing closed up, so a
 * dropped part cannot leave a double space or a space before a full stop.
 */
export function tidy(tokens: Token[]): Token[] {
  const out: Token[] = []
  for (const t of tokens) {
    const last = out[out.length - 1]
    if (t.k === 't') {
      if (!t.v) continue
      if (last && last.k === 't') {
        out[out.length - 1] = text(last.v + t.v)
        continue
      }
    }
    out.push(t)
  }
  return out.map(t => (t.k === 't' ? text(t.v.replace(/ {2,}/g, ' ').replace(/ ([.,;:!?])/g, '$1')) : t))
}

/** Sentences in a row, one space between. */
export function paragraph(sentences: Token[][]): Token[] {
  const out: Token[] = []
  sentences.forEach((sen, i) => {
    if (i > 0) out.push(text(' '))
    out.push(...sen)
  })
  return tidy(out)
}

/** "a, b and c" from parts that are themselves tokens. */
export function list(items: Token[][]): Token[] {
  const out: Token[] = []
  items.forEach((it, i) => {
    if (i > 0) out.push(text(i === items.length - 1 ? ' and ' : ', '))
    out.push(...it)
  })
  return out
}

/** Tokens that are a thing to look at, rather than a word - the ones a note rations. */
const OBJECTS = new Set<Token['k']>(['cat', 'acct', 'date', 'pace', 'split', 'spark'])

export const countObjects = (tokens: Token[]): number => tokens.filter(t => OBJECTS.has(t.k)).length

export function countWords(tokens: Token[]): number {
  return textOf(tokens).split(/\s+/).filter(Boolean).length
}

/**
 * The tokens as plain words: what a screen reader says, what a test reads,
 * what a note is when it is sent as a message. A bar or a line says nothing
 * here; its figures are in the words around it.
 */
export function textOf(tokens: Token[]): string {
  return tokens
    .map(t => {
      switch (t.k) {
        case 't':
          return t.v
        case 'fig':
        case 'dotfig':
          return t.v
        case 'cat':
        case 'acct':
          return t.name
        case 'date':
          return t.label
        case 'arrow':
          return t.dir === 'up' ? '↑' : '↓'
        default:
          return ''
      }
    })
    .join('')
    .replace(/ {2,}/g, ' ')
    .replace(/ ([.,;:!?])/g, '$1')
    .trim()
}
