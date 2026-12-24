import { readAmount } from '@/features/logging/lib/quickParse/text'

/**
 * Money that has not come in yet, in the words of somebody asking what to do
 * with it: "if I get 18,000 salary and a 30,000 bonus, how should I split it?"
 */

const INCOME =
  /\b(salary|sweldo|sahod|pay ?(day|check|cheque|slip)|(my|next|the|monthly) pay|bonus(es)?|13th[- ]month|income|inflows?|commissions?|rebates?|refunds?|freelance|allowance|incentives?|dividends?|winnings?|(get|getting|receive|receiving|earn|earning|have) ([₱\d]|php|an? )|makukuha|matatanggap)/
const SPENDING =
  /\b(rent|bills?|tuition|loans?|debts?|utang|bayad|bayaran|gastos|buy|bili|costs?|spend|owe|fees?|goes up|pay (for|my|the|off))\b/
const PLANNING =
  /\b(split|divide|allocate|allot|budget|plan|spread|distribute|prioriti[sz]e|(ha)?hatiin|paghahati|gawin|do with|use it|spend it|put it|go first|advice|advise|suggest|recommend|should i)\b/
/** Has an answer of its own, which is about the thing and not the money. */
const OF_ITS_OWN = /\b(afford|can i (still )?(buy|get|spend)|should i (buy|get)|kaya (ko|ba))\b/

/** How to do something in the app. Setting money aside is not one. */
const IN_THE_APP =
  /^(how|paano|pano|where|saan)\b.*\b(add|set(?! aside)|change|edit|delete|remove|find|log|record|import|turn)\b/

/** Commas between things, and never the one in 18,000. */
const PARTS = /,(?!\d{3}\b)|;|\.\s|\b(?:and|then|plus|tapos|saka|at)\b/

/** All of the money said to be coming, or null when no amount is given. Rent going up by 2,000 is not it. */
export function comingIn(text: string): number | null {
  let sum = 0
  for (const part of text.split(PARTS)) {
    const amount = readAmount(part)?.amount
    if (!amount || (SPENDING.test(part) && !INCOME.test(part))) continue
    sum += amount
  }
  return sum > 0 ? Math.round(sum * 100) / 100 : null
}

/** Whether it asks what to do with money coming in. `text` is lower case, `imagined` that it has not happened. */
export function asksToShare(text: string, imagined: boolean, asks: boolean): boolean {
  if (!INCOME.test(text) || OF_ITS_OWN.test(text) || IN_THE_APP.test(text)) return false
  const plans = PLANNING.test(text)
  return imagined ? plans || comingIn(text) != null : asks && plans
}
