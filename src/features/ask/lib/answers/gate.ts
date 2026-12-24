import { usualBalance } from '../ledger'
import { bold, STARTERS } from '../words'

import type { Answer } from '../answer'
import type { Intent } from '../intent'
import type { Ledger } from '../ledger'

/** What is said instead of an answer, and what can be done about it here. */
export function gate({ about, amount }: Extract<Intent, { do: 'gate' }>, ledger: Ledger): Answer {
  switch (about) {
    case 'invest':
      return {
        say: 'I don’t pick investments. I can work out how much you could put away without touching your bills, and what to do with it is up to you.',
        next: ['Can I save more?', 'What can I spend today?'],
      }
    case 'loan':
      return loan(amount, ledger)
    case 'expert':
      return {
        say: 'That needs an expert, like an accountant, a lawyer or a doctor. I can help with the money side: what’s due, and what you could set aside for it.',
        next: ['What bills are due?', 'Can I save more?'],
      }
    default:
      return { say: 'I can only help with your money and with Spendr.', next: STARTERS }
  }
}

/** Whether to borrow is theirs to decide. What a payment does to a month is a sum. */
function loan(amount: number | null, ledger: Ledger): Answer {
  const mine = 'Whether to borrow is your call.'
  if (!amount) return { say: `${mine} Tell me the monthly payment and I’ll show what it does to your month.` }
  const month = usualBalance(ledger)
  if (!month)
    return { say: `${mine} I need two full months of entries before I can show what the payment does to yours.` }
  const after = month.spare - amount
  const usually =
    month.spare > 0
      ? `You usually have ${bold(month.spare)} left over in a month.`
      : 'You usually have nothing left over in a month.'
  return {
    say: `${mine} ${usually} ${
      after >= 0
        ? `Paying ${bold(amount)} every month would leave ${bold(after)}.`
        : `Paying ${bold(amount)} every month would leave you ${bold(-after)} short.`
    }`,
    next: ['Can I save more?', 'What bills are due?'],
  }
}
