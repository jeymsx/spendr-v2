import { AnimatePresence } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'

import { useMoveTransfers } from '@/features/recurring/hooks/useMoveTransfers'
import { fmtDateFull } from '@/features/recurring/lib/recurring'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { baseDecimals, fmt } from '@/shared/lib/money/money'
import { numToMoneyStr, parseMoney, typedAmount } from '@/shared/lib/money/moneyInput'
import { toDateInput } from '@/shared/lib/txDate'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import MoneyField from '@/shared/ui/MoneyField'
import { PresenceItem, RowDivider } from '@/shared/ui/Presence'
import Sheet from '@/shared/ui/Sheet'

import type { Recurring } from '@/types'

export interface TransferMoveSheetProps {
  open: boolean
  onClose: () => void
  /** The transfers to check, soonest first: those due (lib/transfers
   *  dueTransfers), or the one a detail page is moving early. */
  due: Recurring[]
}

/**
 * The check before money moves: each transfer that is due, with its amount
 * ready to change, and Move or Skip beside it.
 *
 * One tap moves it, as the owner asked, but never blind: the sheet shows
 * where from, where to and how much first, and the amount is a field, since
 * a short month is exactly when you move 8,000 instead of 10,000. Changing
 * it here changes this time only; the plan keeps its own amount.
 *
 * Several on one day are one sheet, with Move all under them. It closes by
 * itself once each one has been moved or skipped.
 */
export default function TransferMoveSheet({ open, onClose, due: given }: TransferMoveSheetProps) {
  const { move, skip, busy, short } = useMoveTransfers()
  // What each row's field holds, by transfer id; the plan's own amount until typed over.
  const [typed, setTyped] = useState<Record<number, string>>({})
  /* The ones dealt with since it opened. Kept here rather than read off the
     dates, because a transfer moved early from its own page is still in the
     list it was given, just with a later date. */
  const [done, setDone] = useState<number[]>([])
  const due = useMemo(() => given.filter(r => !done.includes(r.id!)), [given, done])

  /* A fresh set of fields each time it opens. The sheet stays mounted
     through its exit, so it cannot be re-keyed from outside; reset while
     rendering the opening, so the old figures never paint for a frame. */
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setTyped({})
      setDone([])
    }
  }

  // Everything moved or skipped: nothing left to check.
  useEffect(() => {
    if (open && due.length === 0) onClose()
  }, [open, due.length, onClose])

  const finish = (r: Recurring) => (ok: boolean) => {
    if (ok) setDone(d => [...d, r.id!])
    return ok
  }

  const amountOf = (r: Recurring) => (typed[r.id!] != null ? parseMoney(typed[r.id!]) : r.amount)
  const today = toDateInput()

  async function moveAll() {
    for (const r of due) {
      // Stops at the first that needs a second look: a shortfall, or no destination.
      if (!finish(r)(await move(r, amountOf(r)))) return
    }
  }

  return (
    <Sheet open={open} onClose={onClose} dismissible={busy == null} ariaLabel="Money to move">
      <div className="pb-1">
        <div className="text-center">
          <h3 className="text-17 font-semibold text-slate-900 dark:text-white">
            {due.length > 1 ? 'Money to move' : 'Move money'}
          </h3>
          <p className="mt-1 text-13 leading-snug text-slate-500 dark:text-slate-400">
            Between your own accounts. Nothing is spent.
          </p>
        </div>

        {/* A row moved or skipped leaves the way rows leave everywhere
            (ui/Presence): it fades through a short blur while its height
            closes, and the next row rises into its place, rather than the
            sheet jumping shorter in a frame. */}
        <Card clip className="mt-5">
          <AnimatePresence initial={false}>
            {due.map((r, i) => {
              const cur = currencyOfAccountName(r.account)
              const amount = amountOf(r)
              const day = r.nextDate.slice(0, 10)
              const late = day < today
              const isShort = short?.id === r.id
              return (
                <PresenceItem key={r.id}>
                  <div data-move-row={r.id}>
                    <div className="px-4 py-3.5 flex flex-col gap-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block text-14 font-semibold text-slate-800 dark:text-white truncate">
                            {r.name}
                          </span>
                          <span className="block text-12 text-slate-500 dark:text-slate-400 truncate">
                            {r.account} to {r.toAccount ?? 'an account not set yet'}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 text-12 ${
                            late
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {late ? `Since ${fmtDateFull(day)}` : day === today ? 'Today' : `Due ${fmtDateFull(day)}`}
                        </span>
                      </div>
                      <MoneyField
                        aria-label={`Amount to move to ${r.toAccount ?? r.name}`}
                        currency={cur}
                        value={typed[r.id!] ?? numToMoneyStr(r.amount)}
                        invalid={!(amount > 0)}
                        onChange={e => {
                          const v = typedAmount(e.target.value, baseDecimals(cur))
                          if (v !== null) setTyped(t => ({ ...t, [r.id!]: v }))
                        }}
                      />
                      {isShort && short && (
                        <p className="text-12 text-amber-600 dark:text-amber-400">
                          {short.account} has {fmt(short.balance, cur)}. Move it anyway?
                        </p>
                      )}
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="flex-1"
                          disabled={busy != null}
                          onClick={() => skip(r).then(finish(r))}
                        >
                          Skip this time
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1"
                          disabled={busy != null || !(amount > 0) || !r.toAccount}
                          onClick={() => move(r, amount).then(finish(r))}
                        >
                          {busy === r.id ? 'Moving…' : isShort ? 'Move anyway' : 'Move'}
                        </Button>
                      </div>
                    </div>
                    <RowDivider hidden={i === due.length - 1} inset="none" />
                  </div>
                </PresenceItem>
              )
            })}
          </AnimatePresence>
        </Card>

        {/* Leaves with the second-last row, so it closes with the list rather
            than vanishing while the row above it is still closing. */}
        <AnimatePresence initial={false}>
          {due.length > 1 && (
            <PresenceItem key="all">
              <div className="pt-4">
                <Button block size="lg" disabled={busy != null} onClick={moveAll}>
                  Move all
                </Button>
              </div>
            </PresenceItem>
          )}
        </AnimatePresence>
      </div>
    </Sheet>
  )
}
