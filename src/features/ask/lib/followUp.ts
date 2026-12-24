import { readAmount } from '@/features/logging/lib/quickParse/text'

import { filledWith } from './answerFor'
import { asksToShare } from './coming'
import { readAhead } from './days'
import { nameIn, periodIn, plainly, supposes } from './understand'

import type { Intent, Known } from './intent'

/**
 * Words that only mean something after what was asked before them: "3,300"
 * after "how much is it?", "what if I wait until payday?" after a price, "and
 * last month?" after a total. Null when it stands on its own.
 */
export function followUp(said: string, known: Known, last: Intent | null): Intent | null {
  if (!last) return null
  const text = plainly(said)
  // A question of its own, whatever came before it.
  if (asksToShare(text, supposes(text), true)) return null

  const onlyAmount =
    /^(?:mga |around |about |it's |its )?(?:₱|php |p)?\s?[\d.,]+\s?k?(?: ?(?:pesos?|php|po|lang))*$/.test(text)
  if (onlyAmount) {
    const amount = readAmount(text)?.amount
    return amount ? filledWith(last, amount) : null
  }

  if (last.do === 'trip' && !last.start) {
    const ahead = readAhead(text, known.now)
    if (ahead) return { ...last, start: ahead.start, end: ahead.end }
  }

  const waits = /\b(wait|payday|next pay|sweldo|sahod|later|after)\b/.test(text)
  if (last.do === 'buy' && last.amount != null && waits && !/\d/.test(text)) return { ...last, when: 'payday' }

  if (!/^(what if|how about|what about|and|e+h|paano kung|kung|pano kung)\b/.test(text)) return null
  if (last.do === 'buy' || last.do === 'save' || last.do === 'share') {
    const amount = readAmount(text)?.amount
    return amount ? { ...last, amount } : null
  }
  if (last.do !== 'spent' && last.do !== 'where') return null
  const category = nameIn(text, known.categories)
  const tag = category ? null : nameIn(text, known.tags)
  const period = periodIn(text)
  if (category || tag)
    return { do: 'spent', about: category ? { category } : { tag: tag! }, period: period ?? last.period }
  return period ? { ...last, period } : null
}
