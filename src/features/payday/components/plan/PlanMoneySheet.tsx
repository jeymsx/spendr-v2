import { useState } from 'react'

import { plainMoney } from '@/features/payday/lib/leftWords'
import { numToMoneyStr, parseMoney } from '@/shared/lib/money/moneyInput'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import PlanAmount from './PlanAmount'

type Pick = 'everything' | 'pay' | 'other'

/**
 * How much of what is there the plan is about: all of it, only what came in,
 * or an amount. The rest is kept out of left to spend, and stays where it is.
 */
export interface PlanMoneySheetProps {
  open: boolean
  onClose: () => void
  /** In the accounts spent from. */
  money: number
  /** Of that, what was there before the pay. */
  before: number
  keep: number
  onKeep: (keep: number) => void
}

export default function PlanMoneySheet({ open, onClose, money, before, keep, onKeep }: PlanMoneySheetProps) {
  const [pick, setPick] = useState<Pick>(
    keep <= 0.005 ? 'everything' : Math.abs(keep - before) < 0.02 ? 'pay' : 'other',
  )
  const [typed, setTyped] = useState(pick === 'other' ? numToMoneyStr(Math.max(0, money - keep)) : '')
  const planning = pick === 'everything' ? money : pick === 'pay' ? money - before : Math.min(parseMoney(typed), money)
  const asking = pick === 'other' && !typed.trim()

  return (
    <Sheet
      open={open}
      onClose={onClose}
      z={120}
      title="Money to plan"
      footer={
        <Button
          block
          disabled={asking}
          onClick={() => {
            onKeep(Math.max(0, Math.round((money - planning) * 100) / 100))
            onClose()
          }}
        >
          {asking ? 'Enter an amount' : `Plan ${plainMoney(planning)}`}
        </Button>
      }
    >
      <p className="mb-2 text-13 text-slate-600 dark:text-slate-300 text-pretty">
        What you leave out stays in your account. It just isn&apos;t counted as yours to spend.
      </p>
      <SheetList>
        <ListRow
          title="Everything there is"
          sub="In the accounts you spend from"
          value={plainMoney(money)}
          picked={pick === 'everything'}
          onClick={() => setPick('everything')}
          line
        />
        {before > 0.005 && (
          <ListRow
            title="Only what came in"
            sub={`${plainMoney(before)} from before is kept out`}
            value={plainMoney(money - before)}
            picked={pick === 'pay'}
            onClick={() => setPick('pay')}
            line
          />
        )}
        <ListRow title="Another amount" picked={pick === 'other'} onClick={() => setPick('other')} />
      </SheetList>
      <PlanAmount shown={pick === 'other'} value={typed} onChange={setTyped} label="Money to plan" />
    </Sheet>
  )
}
