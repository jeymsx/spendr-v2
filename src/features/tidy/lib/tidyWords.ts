import type { Fix } from './fixes'

/** What Tidy entries says about a fix. */

export const entries = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`

export const categoryWord = (category: string) => category || 'No category'

const quoted = (names: string[]) => names.map(n => `“${n}”`)

/** "a", "a and b", "a, b and 3 more". */
export function listOf(words: string[], most = 2): string {
  const shown = words.length > most + 1 ? words.slice(0, most) : words
  const rest = words.length - shown.length
  const all = rest ? [...shown, `${rest} more`] : shown
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : (all[0] ?? '')
}

/** Why these were picked out, over their list. */
export function whyWords(fix: Fix): string {
  const rest = fix.rows.length === 1 ? 'This one isn’t.' : `These ${fix.rows.length} aren’t.`
  const verb = fix.usual === 1 ? 'is' : 'are'
  if (fix.kind === 'name') return `${entries(fix.usual)} ${verb} spelled “${fix.to}”. ${rest}`
  const which = fix.word ? `${entries(fix.usual)} with “${fix.word}”` : entries(fix.usual)
  return `${which} ${verb} in ${fix.to}. ${rest}`
}

/** The line under a name in the list, when it is the spelling that is off. */
export const alsoSpelled = (fix: Fix) => `Also spelled ${listOf(quoted(fix.from))}`
