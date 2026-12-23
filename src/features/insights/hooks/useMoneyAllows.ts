import useForecast from '@/features/insights/hooks/useForecast'
import { safeFigure, safeUntilWords } from '@/features/insights/lib/safeWords'
import { inSentence } from '@/shared/lib/dayWords'
import { fmt } from '@/shared/lib/money/money'

/**
 * What the Budget page says when the money is the tighter of the two: "Your
 * money allows ₱300.00 a day until payday, Dec 29".
 *
 * Home shows the lower of the budget and the money (safeWords.ts toSpend). With
 * the budget the lower one, both pages have the same figure. With the money,
 * the budget's own "A day" is more than Home said is safe, so the page that
 * shows it has to say so.
 *
 * @param perDay  what the budget leaves a day
 */
export default function useMoneyAllows(perDay: number): string | null {
  const { forecast } = useForecast(30)
  if (!forecast) return null
  const money = safeFigure(forecast)
  if (!money.unit || money.value >= perDay) return null
  return `Your money allows ${fmt(money.value)} ${money.unit} ${inSentence(safeUntilWords(forecast))}`
}
