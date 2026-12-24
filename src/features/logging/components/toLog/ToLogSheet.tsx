import { useRef, useState } from 'react'

import AccountPickerSheet from '@/features/accounts/components/AccountPickerSheet'
import CategoryPickerSheet from '@/features/categories/components/CategoryPickerSheet'
import OverdrawWarningSheet from '@/features/logging/components/OverdrawWarningSheet'
import { useToLog } from '@/features/logging/hooks/useToLog'
import { categoryFor } from '@/features/logging/lib/toLog/entry'
import { loggedWords, logWords, takesAccount } from '@/features/logging/lib/toLog/list'
import { overdrawnBy, rowsFor, saveRows, unsaveRows } from '@/features/logging/lib/toLog/save'
import TagSheet from '@/features/tags/components/TagSheet'
import { useTagChoices } from '@/features/tags/hooks/useTagChoices'
import { useTable } from '@/shared/hooks/useTable'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'
import StepBar from '@/shared/ui/StepBar'

import { PaidFrom, WhichDay } from './ListChoices'
import OneToLog from './OneToLog'
import ToLogRow from './ToLogRow'

import type { Picking } from './OneToLog'
import type { ToLog } from '@/features/logging/lib/toLog/entry'
import type { Account, Category } from '@/types'

/** Past this the step marks are too thin to count, and "9 of 30" says it. */
const MOST_STEPS = 14

const NONE: ReadonlySet<number> = new Set()

export interface ToLogSheetProps {
  open: boolean
  onClose: () => void
  /** "7 from this note", "2 to log". */
  title: string
  /** What was read (lib/toLog/readText.ts). Hold on to it between renders. */
  entries: ToLog[]
  /** The days to choose from; none asks Today, Yesterday or another. */
  days?: string[]
  /** YYYY-MM-DD: the day it starts on. */
  day: string
  /** They were said, not written. */
  spoken?: boolean
  /** A line above the list: what was said. */
  intro?: React.ReactNode
  /** Under the list: an offer, or what went wrong. */
  after?: React.ReactNode
  /** The lines smart logging is reading now (entry.ts `line`). Not logged until it has. */
  reading?: ReadonlySet<number>
  /**
   * What to do about the ones that were logged and the ones left out, once
   * the rows are written. What it returns is run by Undo.
   */
  onLogged?: (done: ToLog[], skipped: ToLog[]) => Promise<(() => Promise<void>) | void> | void
  z?: number
}

/**
 * Things to log, listed for a yes: from the lines of a note, or from
 * something said. Shared by both, and by whatever else comes to read words
 * into expenses.
 *
 * Nothing is saved until the button at the bottom, which says how many and how
 * much, and one Undo takes all of it back. What is missing something is at the
 * top and stays out of the count until it has it. Tapping one opens it on its
 * own, in the same sheet, to change or skip, and goes on to the next.
 *
 * It saves the way the add forms do (lib/toLog/save.ts), with their two
 * checks: the same thing logged already, which is marked in the list, and an
 * account going below zero, which is asked about.
 */
export default function ToLogSheet({
  open,
  onClose,
  title,
  entries,
  days = [],
  day: startDay,
  spoken,
  intro,
  after,
  reading = NONE,
  onLogged,
  z = 120,
}: ToLogSheetProps) {
  const { showToast } = useToast()
  const accounts = useTable('accounts', []) as Account[]
  const categories = useTable('categories', []) as Category[]
  const list = useToLog(open, entries, startDay)
  const { items, one, index } = list

  const tagged = useTagChoices(startDay, open ? '' : null).length > 0
  const [picking, setPicking] = useState<Picking | 'all' | null>(null)
  const [over, setOver] = useState<ReturnType<typeof overdrawnBy>>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const saving = useRef(false)

  const ready = items.filter(i => !i.waiting && !reading.has(i.entry.line)).map(i => i.entry)
  const noAccount = entries.filter(takesAccount)
  const wantsAccount = !ready.length && items.some(i => i.waiting === 'account' && !i.entry.unknownAccount)
  // Every one of them is logged already or skipped: there is nothing to log, and nothing wrong.
  const settled = !ready.length && items.every(i => i.waiting === 'skip' || i.waiting === 'already')
  const skipped = items.filter(i => settled || i.waiting === 'skip').map(i => i.entry)

  async function log(anyway = false) {
    if (saving.current) return
    const rows = rowsFor(ready, { day: list.day, categories, trips: list.trips })
    const short = anyway ? null : overdrawnBy(rows, accounts)
    if (short) {
      setOver(short)
      return
    }
    saving.current = true
    try {
      await saveRows(rows)
      const undo = await onLogged?.(ready, skipped)
      onClose()
      if (!rows.length) return
      showToast(loggedWords(ready), 'success', {
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            await unsaveRows(rows)
            await undo?.()
            showToast('Undone')
          } catch (e) {
            console.error('[ToLogSheet] undo failed:', e)
            showToast('Could not undo that. Try again.', 'error')
          }
        },
      })
    } catch (e) {
      console.error('[ToLogSheet] save failed:', e)
      showToast('Could not log these. Try again.', 'error')
    } finally {
      saving.current = false
    }
  }

  /** "Looks right": on to the next, unless this one still cannot be logged. */
  function accept() {
    if (!one) return
    const { entry, waiting } = one
    if (waiting === 'amount') {
      amountRef.current?.focus()
      return
    }
    if (waiting === 'toAccount') {
      setPicking('toAccount')
      return
    }
    if (waiting === 'account' && entry.unknownAccount) {
      setPicking('account')
      return
    }
    if (waiting === 'skip') list.fix(entry.key, { skip: false })
    if (waiting === 'already') list.fix(entry.key, { again: true })
    list.next()
  }

  const footer = one ? (
    <div className="flex gap-2.5">
      <Button
        variant="secondary"
        className="flex-1"
        onClick={() => {
          list.fix(one.entry.key, { skip: true })
          list.next()
        }}
      >
        Skip
      </Button>
      <Button className="flex-[2]" onClick={accept}>
        {one.waiting === 'already' ? 'Log anyway' : 'Looks right'}
      </Button>
    </div>
  ) : wantsAccount ? (
    <Button block onClick={() => setPicking('all')}>
      Choose an account
    </Button>
  ) : (
    <Button block disabled={!ready.length && !settled} onClick={() => log()}>
      {settled ? 'Done' : logWords(ready, items.length)}
    </Button>
  )

  const kinds = new Set(noAccount.map(e => e.type))
  const picked = picking === 'all' ? list.account : picking === 'toAccount' ? one?.entry.toAccount : one?.entry.account
  const otherSide =
    one?.entry.type === 'transfer' ? (picking === 'toAccount' ? one.entry.account : one.entry.toAccount) : null

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        onBack={one ? () => list.show(null) : null}
        z={z}
        title={one ? `${index + 1} of ${items.length}` : title}
        titleAction={
          one ? (
            <Button size="xs" variant="secondary" className="px-4" onClick={() => list.show(null)}>
              Back
            </Button>
          ) : null
        }
        footer={footer}
      >
        {one ? (
          <>
            {items.length > 1 && items.length <= MOST_STEPS && (
              <StepBar at={index} count={items.length} label="Things to log" />
            )}
            <OneToLog
              key={one.entry.key}
              item={one}
              categories={categories}
              onFix={change => list.fix(one.entry.key, change)}
              onPick={setPicking}
              tagged={tagged || !!one.entry.tags}
              spoken={spoken}
              amountRef={amountRef}
            />
          </>
        ) : (
          <>
            {intro}
            {days.length !== 1 && entries.some(e => !e.day) && (
              <WhichDay days={days} day={list.day} onDay={list.setDay} />
            )}
            {noAccount.length > 0 && (
              <PaidFrom
                label={kinds.size > 1 ? 'Account' : kinds.has('inflow') ? 'Received in' : 'Paid from'}
                account={list.account}
                onPick={() => setPicking('all')}
              />
            )}
            <SheetList className="mt-2">
              {items.map((item, i) => (
                <ToLogRow
                  key={item.entry.key}
                  line={i < items.length - 1}
                  item={item}
                  categories={categories}
                  day={list.day}
                  reading={reading.has(item.entry.line)}
                  onOpen={() => list.show(item.entry.key)}
                />
              ))}
            </SheetList>
            {after}
          </>
        )}
      </Sheet>

      <CategoryPickerSheet
        open={open && picking === 'category' && !!one}
        onClose={() => setPicking(null)}
        categories={categories.filter(c => (c.type ?? 'expense') === (one?.entry.type ?? 'expense'))}
        selected={one ? categoryFor(one.entry, categories) : null}
        onSelect={c => one && list.fix(one.entry.key, { category: c.name })}
      />
      <TagSheet
        open={open && picking === 'tags' && !!one}
        onClose={() => setPicking(null)}
        tags={one?.entry.tags ?? []}
        onChange={tags => one && list.fix(one.entry.key, { tags })}
        day={one?.entry.day ?? list.day}
        z={z + 10}
      />
      <AccountPickerSheet
        open={open && !!picking && picking !== 'category' && picking !== 'tags'}
        onClose={() => setPicking(null)}
        accounts={accounts}
        selected={accounts.find(a => a.name === picked) ?? null}
        exclude={otherSide ? [accounts.find(a => a.name === otherSide)?.id] : []}
        onSelect={a => {
          if (picking === 'all') list.setAccount(a.name)
          else if (one) list.fix(one.entry.key, picking === 'toAccount' ? { toAccount: a.name } : { account: a.name })
        }}
      />
      <OverdrawWarningSheet
        open={!!over}
        z={z + 10}
        onClose={() => setOver(null)}
        onSaveAnyway={() => log(true)}
        accountName={over?.name}
        balance={over?.balance}
        amount={over?.amount}
      />
    </>
  )
}
