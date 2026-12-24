import { useState } from 'react'

import { plainMoney, shortDay } from '@/features/payday/lib/leftWords'
import { cardOptions, planCard } from '@/features/payday/lib/paydayPlan'
import { cardQuestion, cardSince } from '@/features/payday/lib/planWords'
import { numToMoneyStr, parseMoney } from '@/shared/lib/money/moneyInput'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import PlanAmount from './PlanAmount'

import type { CardToPay } from '@/features/payday/lib/cardNow'
import type { CardTaken } from '@/features/payday/lib/leftToSpend'
import type { CardChoice, PlannedCard } from '@/features/payday/lib/paydayPlan'

const TITLE: Record<CardChoice, string> = {
  all: 'All of it',
  half: 'Half now, half next payday',
  min: 'Only the minimum',
  other: 'Another amount',
}

/** What picking it means, under its name. */
function meaning(choice: Exclude<CardChoice, 'other'>, toPay: CardToPay): string {
  if (choice === 'all') return 'Nothing left for next payday'
  if (choice === 'min') return 'The bank charges interest on the rest'
  return toPay.due ? 'Paid in full by the due date' : 'The rest comes off your next salary'
}

/**
 * How much of a card this salary pays.
 *
 * Halves are only offered while the second half still lands by the due date;
 * when it would not, the row stays and says why.
 */
export interface CardPaySheetProps {
  open: boolean
  onClose: () => void
  card: CardTaken
  toPay: CardToPay
  /** The next payday. */
  until: Date
  onPick: (entry: PlannedCard | null) => void
}

export default function CardPaySheet({ open, onClose, card, toPay, until, onPick }: CardPaySheetProps) {
  const currency = card.account.currency
  const options = cardOptions(toPay, until)
  // What the plan has for it now, read once as the sheet opens.
  const [start] = useState((): { choice: CardChoice; typed: string } => {
    const paying = Math.max(0, toPay.amount - card.putOff)
    const match = options.find(o => !o.why && Math.abs(o.pay - paying) < 0.02)
    return { choice: match?.choice ?? 'other', typed: match ? '' : numToMoneyStr(paying) }
  })
  const [choice, setChoice] = useState<CardChoice>(start.choice)
  const [typed, setTyped] = useState(start.typed)
  const pay =
    choice === 'other'
      ? Math.min(parseMoney(typed), toPay.amount)
      : (options.find(o => o.choice === choice)?.pay ?? toPay.amount)
  const money = (v: number) => plainMoney(v, currency)
  const since = cardSince(card)
  const asking = choice === 'other' && !typed.trim()

  return (
    <Sheet
      open={open}
      onClose={onClose}
      z={120}
      title={`Pay ${card.account.name}`}
      footer={
        <Button
          block
          disabled={asking}
          onClick={() => {
            onPick(planCard(toPay, choice, pay))
            onClose()
          }}
        >
          {asking ? 'Enter an amount' : `Set aside ${money(pay)}`}
        </Button>
      }
    >
      <p className="mb-2 text-13 text-slate-600 dark:text-slate-300 text-pretty">{cardQuestion(toPay, currency)}</p>
      <SheetList>
        {options.map(o => (
          <ListRow
            key={o.choice}
            title={TITLE[o.choice]}
            sub={o.why && toPay.due ? `Due ${shortDay(toPay.due)}, before your next payday` : meaning(o.choice, toPay)}
            value={money(o.pay)}
            picked={choice === o.choice}
            disabled={!!o.why}
            onClick={() => setChoice(o.choice)}
            line
          />
        ))}
        <ListRow title={TITLE.other} picked={choice === 'other'} onClick={() => setChoice('other')} />
      </SheetList>
      <PlanAmount
        shown={choice === 'other'}
        value={typed}
        onChange={setTyped}
        currency={currency}
        label={`Amount for ${card.account.name}`}
      />
      {since && <p className="mt-2 text-12 text-slate-500 dark:text-slate-400 text-pretty">{since}</p>}
    </Sheet>
  )
}
