/**
 * Amounts said as words, into digits: "grab two fifty, kape bente singko".
 *
 * A recording usually comes back with digits in it, and now and then without,
 * most often for amounts said the way people say them. English, Tagalog, and
 * the Spanish numbers Tagalog counts money in.
 */

const UNITS: Record<string, number> = {}
const add = (n: number, words: string) => words.split(' ').forEach(w => (UNITS[w] = n))
add(1, 'one isa isang uno')
add(2, 'two dalawa dalawang dos')
add(3, 'three tatlo tatlong tres')
add(4, 'four apat kwatro kuwatro')
add(5, 'five lima limang singko')
add(6, 'six anim sais seis')
add(7, 'seven pito pitong syete siyete')
add(8, 'eight walo walong otso')
add(9, 'nine siyam nwebe nuwebe')
add(10, 'ten sampu sampung diyes dyes')
add(11, 'eleven onse')
add(12, 'twelve dose')
add(13, 'thirteen trese')
add(14, 'fourteen katorse')
add(15, 'fifteen kinse')
add(16, 'sixteen disisais')
add(17, 'seventeen disisyete')
add(18, 'eighteen disiotso')
add(19, 'nineteen disinwebe')
add(20, 'twenty dalawampu dalawampung bente beinte')
add(30, 'thirty tatlumpu tatlumpung trenta treinta')
add(40, 'forty fourty apatnapu kwarenta kuwarenta')
add(50, 'fifty limampu limampung singkwenta singkuwenta')
add(60, 'sixty animnapu sisenta saisenta')
add(70, 'seventy pitumpu pitumpung sitenta')
add(80, 'eighty walumpu walumpung otsenta')
add(90, 'ninety siyamnapu nobenta')

const HUNDRED = new Set('hundred daan daang raan raang siyento siyentos syento syentos'.split(' '))
const THOUSAND = new Set('thousand libo libong mil k'.split(' '))
const WHOLE: Record<string, number> = { sandaan: 100, sandaang: 100, sanlibo: 1000, sanlibong: 1000 }
/** Between two parts of one number: "two hundred and fifty", "dalawang daan at limampu", "apat na raan". */
const LINK = new Set(['and', 'at', "'t", 't', 'na'])

type Kind = 'unit' | 'teen' | 'ten' | 'hundred' | 'thousand'

/** A number word; `n` is 0 for one that multiplies what came before it. */
interface Said {
  kind: Kind
  n: number
}

function kindOf(w: string): Said | null {
  if (w in UNITS) return { kind: UNITS[w] < 10 ? 'unit' : UNITS[w] < 20 ? 'teen' : 'ten', n: UNITS[w] }
  if (w in WHOLE) return { kind: WHOLE[w] === 100 ? 'hundred' : 'thousand', n: WHOLE[w] }
  if (HUNDRED.has(w)) return { kind: 'hundred', n: 0 }
  if (THOUSAND.has(w)) return { kind: 'thousand', n: 0 }
  return null
}

export function digitsForWords(text: string): string {
  // The store first, said or written, then "twenty-five", which is two of them.
  const loose = text.replace(/\b(?:7|seven)[\s-]+eleven\b/gi, '7-Eleven').replace(/\p{L}+-\p{L}+/gu, m => {
    const [a, b] = m.toLowerCase().split('-')
    return kindOf(a) && kindOf(b) ? m.replace('-', ' ') : m
  })
  const words = [...loose.matchAll(/[\p{L}']+|\d+(?:[.,]\d+)*/gu)].map(m => ({
    w: m[0].toLowerCase(),
    at: m.index,
    end: m.index + m[0].length,
  }))
  /** Only spaces between this word and the one before: a comma starts another number. */
  const joined = (i: number) => /^\s*$/.test(loose.slice(words[i - 1].end, words[i].at))

  let out = ''
  let kept = 0
  for (let i = 0; i < words.length; i++) {
    if (loose[words[i].at - 1] === '-') continue
    let total = 0
    let cur = 0
    let last: Kind | null = null
    let used = 0
    let j = i
    for (; j < words.length; j++) {
      if (j > i && !joined(j)) break
      const w = words[j].w
      // "at" is also "and" between two things bought: only a link when more of the number follows.
      if (LINK.has(w) && last && j + 1 < words.length && joined(j + 1)) {
        const next = kindOf(words[j + 1].w)
        const more = next && (w === 'na' ? next.kind === 'hundred' : last === 'hundred' || last === 'thousand')
        if (more && (w === 'na' || next.n > 0)) continue
        break
      }
      // "2 thousand": digits only ever start one.
      const after: Said | null = j + 1 < words.length ? kindOf(words[j + 1].w) : null
      const digits: boolean = !last && after?.n === 0 && /^\d+$/.test(w)
      const k: Said | null = kindOf(w) ?? (digits ? { kind: 'unit', n: Number(w) } : null)
      if (!k || (k.kind === 'thousand' && w === 'k' && !last)) break
      if (k.kind === 'hundred') {
        if (last === 'hundred' || last === 'ten') break
        cur = k.n || (cur || 1) * 100
      } else if (k.kind === 'thousand') {
        if (total) break
        total = k.n || (cur || 1) * 1000
        cur = 0
      } else if (!last || last === 'hundred' || last === 'thousand') cur += k.n
      else if (last === 'ten' && k.kind === 'unit') cur += k.n
      // "two fifty", "one eighty", "twelve fifty": the hundred nobody says.
      else if ((last === 'unit' || last === 'teen') && k.kind !== 'unit' && cur < 20) cur = cur * 100 + k.n
      else break
      last = k.kind
      used++
    }
    const n = total + cur
    // One small word is not an amount: "one coffee", "for two".
    if (used && (n >= 10 || used > 1) && !/^\d+$/.test(loose.slice(words[i].at, words[j - 1].end))) {
      out += loose.slice(kept, words[i].at) + String(n)
      kept = words[j - 1].end
      i = j - 1
    }
  }
  return out + loose.slice(kept)
}
