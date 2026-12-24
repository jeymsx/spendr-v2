/**
 * What Ask Spendr leaves to somebody else, told on the phone before anything
 * is sent: what to invest in, whether to borrow, and tax, law and health.
 *
 * Only a question that wants a decision made. What was spent on medicine, or
 * how much of a loan is left, is about their own money and is answered.
 */
export type Gate = 'invest' | 'loan' | 'expert' | 'other'

/** About what has happened already, which is a figure and not advice. */
const PAST =
  /\b(did i|have i|i (spent|paid|owe|owed)|do i owe|spent|gastos|nagastos|binayad|last (month|week|year)|so far|due|left on)\b/

const INVEST =
  /\b(stocks?|crypto|bitcoins?|btc|ethereum|eth|solana|forex|day trading|uitfs?|mutual funds?|index funds?|etfs?|bonds?|t-?bills?|reits?|mp2|nfts?|time deposits?|invest|investing|investments?|mag-?invest|puhunan)\b/
const LOAN =
  /\b(loans?|borrow|borrowing|mangutang|umutang|uutang|cash advance|mortgage|hulugan|installments?|sangla|pawn)\b/
const TAKE =
  /\b(should i|can i|could i|is it (ok|okay|good|wise|smart|worth)|worth it|good idea|dapat ba|okay ba|ok ba|pwede ba|take|get|apply|better)\b/
const EXPERT = [
  /\b(file|pay|avoid|lower|reduce|compute|deduct|declare|claim)\b.*\b(tax(es)?|bir|itr)\b/,
  /\b(tax(es)?|bir|itr)\b.*\b(file|avoid|lower|reduce|deduct\w*|declare|claim|penalt\w*)\b/,
  /\b(sue|lawyer|attorney|legal|illegal|lawsuit|demanda|small claims)\b/,
  /\b(what|which|should i|can i|anong|ano)\b.*\b(medicines?|gamot|dosage|diagnos\w*|symptoms?)\b/,
]

/** `text` is lower case. */
export function gateOf(text: string): Exclude<Gate, 'other'> | null {
  if (PAST.test(text)) return null
  if (EXPERT.some(re => re.test(text))) return 'expert'
  if (INVEST.test(text)) return 'invest'
  if (LOAN.test(text) && TAKE.test(text)) return 'loan'
  return null
}
