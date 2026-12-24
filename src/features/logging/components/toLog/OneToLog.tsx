import { useLayoutEffect, useRef, useState } from 'react'

import { dupWhen } from '@/features/logging/lib/dupWhen'
import { categoryOf, titleOf } from '@/features/logging/lib/toLog/entry'
import { moneyWords } from '@/features/logging/lib/toLog/list'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { baseDecimals, zeroAmount } from '@/shared/lib/money/money'
import { moneyChangeHandler, numToMoneyStr, parseMoney } from '@/shared/lib/money/moneyInput'
import AmountInput from '@/shared/ui/AmountInput'
import Chip from '@/shared/ui/Chip'
import DateInput from '@/shared/ui/DateInput'
import RowChevron from '@/shared/ui/RowChevron'

import { daysAgo, longDay } from './days'
import { ToLogTile } from './ToLogRow'

import type { Fix, ListItem } from '@/features/logging/lib/toLog/list'
import type { Category } from '@/types'

/** An amount as somebody would type it: 185, and 12.50 rather than 12.5. */
const typed = (n: number, currency: string) => numToMoneyStr(n, currency).replace(/\.\d$/, cents => `${cents}0`)

const ROW =
  'relative w-full flex items-center justify-between gap-4 min-h-[58px] py-2 border-t border-edge dark:border-white/[0.07] text-left'

function RowBody({
  label,
  value,
  note,
  empty,
}: {
  label: string
  value: string | null
  note?: string
  /** What it says with nothing chosen, where that is fine. Without it, it asks. */
  empty?: string
}) {
  return (
    <>
      <span className="shrink-0 text-15 text-slate-500 dark:text-slate-400">{label}</span>
      <span className="min-w-0 flex items-center gap-2 text-right">
        <span className="min-w-0">
          <span
            className={`block truncate text-15 font-semibold ${value ? 'text-slate-900 dark:text-white' : empty ? 'text-slate-500 dark:text-slate-400' : 'accent-ink'}`}
          >
            {value ?? empty ?? 'Choose'}
          </span>
          {note && <span className="block truncate text-12 text-slate-500 dark:text-slate-400">{note}</span>}
        </span>
        <RowChevron />
      </span>
    </>
  )
}

export type Picking = 'category' | 'account' | 'toAccount' | 'tags'

export interface OneToLogProps {
  item: ListItem
  categories: Category[]
  onFix: (change: Fix) => void
  onPick: (what: Picking) => void
  /** This person uses tags, so there is a row for them. */
  tagged?: boolean
  /** It was said, rather than written. */
  spoken?: boolean
  /** Set to put the caret in the amount, for a button outside that needs one. */
  amountRef: React.RefObject<HTMLInputElement>
}

/**
 * One thing to log, on its own: its amount and name to type over, and what it
 * is filed under, paid from and dated, each opening the picker the add forms
 * use. What is changed here is kept as it is changed; the sheet's footer only
 * moves on.
 */
export default function OneToLog({ item, categories, onFix, onPick, tagged, spoken, amountRef }: OneToLogProps) {
  const { entry, waiting, like } = item
  const currency = currencyOfAccountName(entry.account)
  const [amount, setAmount] = useState(() => (entry.amount ? typed(entry.amount, currency) : ''))
  const nameRef = useRef<HTMLInputElement>(null)

  /* Opened to add an amount: the caret goes there at once. In a layout effect,
     so it is still inside the tap that opened this, which is the only time an
     iPhone brings its keyboard up. */
  const wantsAmount = waiting === 'amount' && !entry.amounts
  useLayoutEffect(() => {
    if (wantsAmount) amountRef.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setTo = (text: string) => {
    setAmount(text)
    onFix({ amount: parseMoney(text) || null })
  }
  const transfer = entry.type === 'transfer'
  const wrote = entry.accountSaid ?? (entry.account ? undefined : entry.unknownAccount)

  return (
    <div>
      <div className="flex flex-col items-center text-center pt-8 pb-7">
        <ToLogTile entry={entry} categories={categories} />
        <div className="mt-4 w-full text-38 leading-none text-slate-900 dark:text-white">
          <AmountInput
            ref={amountRef}
            value={amount}
            onChange={moneyChangeHandler(setTo, baseDecimals(currency))}
            currency={currency}
            placeholder={zeroAmount(currency)}
            label="Amount"
          />
        </div>
        {entry.amounts && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {[...new Set(entry.amounts)].map(n => (
              <Chip key={n} on={entry.amount === n} onClick={() => setTo(typed(n, currency))}>
                {moneyWords(n, entry.account)}
              </Chip>
            ))}
          </div>
        )}
        {transfer ? (
          <p className="mt-3 text-17 font-semibold text-slate-900 dark:text-white">Transfer</p>
        ) : (
          <input
            ref={nameRef}
            value={entry.what}
            onChange={e => onFix({ what: e.target.value.slice(0, 80) })}
            onKeyDown={e => {
              if (e.key === 'Enter') nameRef.current?.blur()
            }}
            placeholder={titleOf({ ...entry, what: '' }, categories)}
            aria-label="What it was"
            autoCapitalize="sentences"
            enterKeyHint="done"
            className="mt-3 w-full truncate bg-transparent text-center outline-none text-17 font-semibold text-slate-900 dark:text-white
              placeholder-slate-400 dark:placeholder-slate-500"
          />
        )}
        {like && (
          <p className="mt-2 text-13 text-amber-700 dark:text-amber-300">
            Looks logged already, {dupWhen(entry.day).replace(/^on /, '')}
          </p>
        )}
      </div>

      {!transfer && (
        <button type="button" className={`${ROW} press press-fade`} onClick={() => onPick('category')}>
          <RowBody label="Category" value={categoryOf(entry, categories)} />
        </button>
      )}
      <button type="button" className={`${ROW} press press-fade`} onClick={() => onPick('account')}>
        <RowBody
          label={transfer ? 'From' : 'Account'}
          value={entry.account}
          note={wrote ? `You ${spoken ? 'said' : 'wrote'} “${wrote}”` : undefined}
        />
      </button>
      {transfer && (
        <button type="button" className={`${ROW} press press-fade`} onClick={() => onPick('toAccount')}>
          <RowBody label="To" value={entry.toAccount} />
        </button>
      )}
      {transfer && !!entry.fee && (
        <div className={ROW}>
          <span className="text-15 text-slate-500 dark:text-slate-400">Fee</span>
          <span className="text-15 font-semibold text-slate-900 dark:text-white">
            {moneyWords(entry.fee, entry.account)}
          </span>
        </div>
      )}
      <div className={ROW}>
        <RowBody label="Day" value={longDay(entry.day ?? daysAgo(0))} />
        <DateInput
          overlay
          align="end"
          value={entry.day ?? daysAgo(0)}
          max={daysAgo(0)}
          onChange={e => {
            if (e.target.value) onFix({ day: e.target.value })
          }}
          onClick={e => {
            try {
              e.currentTarget.showPicker?.()
            } catch {
              /* an older browser opens it by itself */
            }
          }}
          aria-label="Day"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
        />
      </div>
      {tagged && !transfer && (
        <button type="button" className={`${ROW} press press-fade`} onClick={() => onPick('tags')}>
          <RowBody label="Tags" value={entry.tags?.map(t => `#${t}`).join(' ') ?? null} empty="None" />
        </button>
      )}
    </div>
  )
}
