import useLeftToSpend from '@/features/payday/hooks/useLeftToSpend'
import { dayMoney, untilWords } from '@/features/payday/lib/leftWords'

/**
 * What the Budget page says when the money is the tighter of the two: "Your
 * money allows ₱300 a day until Dec 29".
 *
 * The budget is what you meant to spend this month, and left to spend is what
 * there is until payday. When a day of the budget is more than a day of the
 * money, the page that shows the budget has to say so.
 *
 * @param perDay  what the budget leaves a day
 */
export default function useMoneyAllows(perDay: number): string | null {
  const left = useLeftToSpend()
  if (!left || !left.hasSpending || left.perDay >= perDay) return null
  // The account they live on is not in it, so the figure would only mislead.
  if (left.uncounted.length > 0) return null
  if (left.left <= 0.005) return `Your money is spoken for ${untilWords(left.period)}`
  return `Your money allows ${dayMoney(left.perDay)} a day ${untilWords(left.period)}`
}
