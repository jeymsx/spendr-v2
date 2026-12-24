import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

import { setDone } from '@/features/ask/lib/talk'
import ToLogRow from '@/features/logging/components/toLog/ToLogRow'
import ToLogSheet from '@/features/logging/components/toLog/ToLogSheet'
import { learnLedger } from '@/features/logging/lib/quickParse'
import { localDateStr } from '@/features/logging/lib/terms'
import { listOf, logWords } from '@/features/logging/lib/toLog/list'
import { readText } from '@/features/logging/lib/toLog/readText'
import { overdrawnBy, rowsFor, saveRows, unsaveRows } from '@/features/logging/lib/toLog/save'
import { useTable } from '@/shared/hooks/useTable'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'

import type { Spendrs } from '@/features/ask/lib/talk'
import type { Account, Category, Recurring, Template, Transaction } from '@/types'

/**
 * Something said that happened: "grab 250, kape 180, gcash". The entries it
 * was read into, and one button that logs them.
 *
 * It is the list a note gets (features/logging/components/toLog): the same
 * rows, the same saving. What cannot be logged as it stands - no account, a
 * number that could be two, an account that would go below zero - opens that
 * list's own sheet to settle it.
 */
export default function LogCard({ text, message, last }: { text: string; message: Spendrs; last: boolean }) {
  const { showToast } = useToast()
  const accounts = useTable('accounts', []) as Account[]
  const categories = useTable('categories', []) as Category[]
  const recurring = useTable('recurring', []) as Recurring[]
  const templates = useTable('templates', []) as Template[]
  const txs = useTable('transactions', []) as Transaction[]
  const trips = useTable('trips')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const done = message.done.card

  const today = localDateStr(new Date())
  const knowledge = useMemo(
    () => learnLedger(txs),
    // Once per ledger, as quick log does it: it reads every row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [txs.length],
  )
  // Read once. A category added later is no reason for what is on screen to change.
  const [entries] = useState(() => readText(text, 0, { accounts, categories, recurring, templates, knowledge }))
  const items = useMemo(
    // Once logged, the rows it made would look like the ones being logged.
    () => listOf(entries, {}, { day: today, account: null, trips }, done ? [] : txs),
    [entries, today, trips, txs, done],
  )
  const ready = items.filter(i => !i.waiting).map(i => i.entry)
  const settled = ready.length === items.length

  async function log() {
    if (busy) return
    const rows = rowsFor(ready, { day: today, categories, trips })
    // What needs an answer is asked in the sheet, which has the questions.
    if (!settled || overdrawnBy(rows, accounts)) {
      setOpen(true)
      return
    }
    setBusy(true)
    try {
      await saveRows(rows)
      setDone(message.id, 'card', { undo: () => unsaveRows(rows) })
    } catch (e) {
      console.error('[Ask Spendr] could not log:', e)
      showToast('Could not log these. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function undo() {
    if (busy || !done?.undo) return
    setBusy(true)
    try {
      await done.undo()
      setDone(message.id, 'card', null)
    } catch (e) {
      console.error('[Ask Spendr] could not undo:', e)
      showToast('Could not undo that. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {items.map((item, i) => (
        <ToLogRow
          key={item.entry.key}
          item={item}
          categories={categories}
          day={today}
          line={i < items.length - 1}
          onOpen={() => !done && setOpen(true)}
        />
      ))}
      <div className="p-3">
        <Button
          block
          size="sm"
          variant={done ? 'secondary' : last ? 'primary' : 'tint'}
          disabled={busy || (!!done && !done.undo)}
          onClick={done ? undo : log}
        >
          {done ? (done.undo ? 'Undo' : 'Logged') : settled ? logWords(ready, items.length) : 'Check before logging'}
        </Button>
      </div>
      {/* On the page itself: the conversation fades out at its ends, and a
          sheet inside it would be cut off there with it. */}
      {createPortal(
        <ToLogSheet
          open={open}
          onClose={() => setOpen(false)}
          title={`${entries.length} to log`}
          entries={entries}
          days={[today]}
          day={today}
          onLogged={async () => {
            setDone(message.id, 'card', { undo: null })
            return async () => setDone(message.id, 'card', null)
          }}
        />,
        document.body,
      )}
    </>
  )
}
