import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import SmartLoggingSheet from '@/features/logging/components/SmartLoggingSheet'
import ToLogSheet from '@/features/logging/components/toLog/ToLogSheet'
import { useSmartLogging } from '@/features/logging/hooks/useSmartLogging'
import { useSmartRead } from '@/features/logging/hooks/useSmartRead'
import { learnLedger } from '@/features/logging/lib/quickParse'
import { smartTrouble } from '@/features/logging/lib/smart/askSmart'
import { localDateStr } from '@/features/logging/lib/terms'
import { alreadyLogged } from '@/features/logging/lib/toLog/already'
import { noteSpending } from '@/features/notes/lib/noteLines'
import { forgetLogged, loggedIn, notLogged, rememberLogged } from '@/features/notes/lib/noteLogged'
import WalletFace from '@/shared/components/WalletFace'
import { useTable } from '@/shared/hooks/useTable'
import { leaveThen } from '@/shared/lib/backGuard'
import { plural } from '@/shared/lib/plural'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import { cx } from '@/shared/ui/cx'
import TextButton from '@/shared/ui/TextButton'

import type { ToLog } from '@/features/logging/lib/toLog/entry'
import type { NoteRow } from '@/types'

/** A list nobody has touched in this long was either logged by hand or never going to be. */
const FRESH_DAYS = 45

/** What the sheet was opened with. The note underneath may be saved, or synced, while it is up. */
interface Opened {
  entries: ToLog[]
  lines: ReadonlyMap<number, string>
  days: string[]
  day: string
}
const NOTHING: Opened = { entries: [], lines: new Map(), days: [], day: '' }

export interface NoteToLogProps {
  note: NoteRow
  /** While it is being written in on a phone: the keyboard is up, and the list is not finished. */
  hidden: boolean
  /** Writes what is typed, so that what is remembered goes on the note as it is. */
  flush: () => Promise<void>
  /** Says what there is to stop offering, for the note's own menu; null for nothing. */
  onOffer: (stop: (() => void) | null) => void
}

/**
 * "7 to log": a note's lines that look like money spent and are not logged,
 * and the list of them (features/logging/components/toLog/ToLogSheet.tsx) over
 * the note.
 *
 * Found on this phone, for free, with no smart logging and no signal
 * (notes/lib/noteLines.ts). Smart logging, when it is on, reads only the lines
 * the phone could not settle, and only once the list is open.
 *
 * What is logged is remembered on the note, beside its words
 * (notes/lib/noteLogged.ts), so a line is offered once.
 */
export default function NoteToLog({ note, hidden, flush, onOffer }: NoteToLogProps) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const smart = useSmartLogging()
  const accounts = useTable('accounts', [])
  const categories = useTable('categories', [])
  const txs = useTable('transactions', [])
  const recurring = useTable('recurring', [])
  const templates = useTable('templates', [])
  const noteId = note.id as number

  const [opened, setOpened] = useState<Opened | null>(null)
  const [last, setLast] = useState<Opened>(NOTHING)
  const [asking, setAsking] = useState(false)

  // Once per ledger and not per letter, as quick log does it: it reads every row.
  const knowledge = useMemo(
    () => learnLedger(txs ?? []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [txs?.length],
  )
  // After the typing, never in its way.
  const doc = useDeferredValue(note.doc)
  const [now] = useState(() => Date.now())
  const editedAt = new Date(note.editedAt ?? now)
  const edited = localDateStr(editedAt)
  const stale = now - editedAt.getTime() > FRESH_DAYS * 86_400_000

  const found = useMemo<Opened>(() => {
    if (stale) return NOTHING
    const spending = noteSpending(doc, { accounts, categories, recurring, templates, knowledge })
    const day = spending.days.at(-1) ?? edited
    const open = notLogged(spending.entries, loggedIn(doc))
    // Logged by hand, on any of the days this could be about.
    const there = new Set(
      (spending.days.length ? spending.days : [day]).flatMap(d => [
        ...alreadyLogged(open, { day: d, txs: txs ?? [] }).keys(),
      ]),
    )
    const entries = open.length > there.size ? open : []
    return { entries, lines: spending.lines, days: spending.days, day }
  }, [doc, stale, edited, accounts, categories, recurring, templates, knowledge, txs])

  const count = found.entries.length
  // The number stays while the pill fades out.
  const [said, setSaid] = useState(count)
  if (count && count !== said) setSaid(count)
  const show = count > 0 && !hidden && !opened

  const list = opened ?? last
  const { entries, unclear, reading, trouble } = useSmartRead(list.entries, list.lines, !!opened && smart.on)

  const close = () => {
    setLast(list)
    setOpened(null)
  }

  /* The words kept are the lines' own, as the phone read them, so that the
     next reading finds them. Smart logging can say one line is two things:
     that line is done when all of what came of it is. */
  function settled(done: ToLog[]): string[] {
    const keys = new Set(done.map(e => e.key))
    const linesDone = new Set(
      entries.filter(e => entries.filter(x => x.line === e.line).every(x => keys.has(x.key))).map(e => e.line),
    )
    return list.entries.filter(e => linesDone.has(e.line) || keys.has(e.key)).map(e => e.said)
  }

  async function remember(words: string[]) {
    if (!words.length) return
    await flush()
    await rememberLogged(noteId, words)
    return () => forgetLogged(noteId, words)
  }

  /* A note that is not about spending after all: its lines are kept as if
     they were logged, so only what is written after this is offered. */
  async function dismiss() {
    const undo = await remember(found.entries.map(e => e.said))
    showToast('Won’t offer these again', 'success', { actionLabel: 'Undo', onAction: () => void undo?.() })
  }

  const stop = useRef(dismiss)
  useEffect(() => {
    stop.current = dismiss
  })
  const offering = count > 0
  useEffect(() => {
    onOffer(offering ? () => void stop.current() : null)
    return () => onOffer(null)
  }, [offering, onOffer])

  const offer = unclear > 0 && smart.possible && !smart.on && !smart.answered
  const failed = trouble && trouble !== 'off' && reading.size === 0
  const after = (offer || failed) && (
    <div className="pt-3 pb-1 text-center text-balance text-13 text-slate-500 dark:text-slate-400">
      {offer && (
        <p>
          {plural(unclear, 'line isn’t', 'lines aren’t')} clear.{' '}
          <TextButton size="inherit" onClick={() => setAsking(true)}>
            Read {unclear === 1 ? 'it' : 'them'} for me
          </TextButton>
        </p>
      )}
      {failed && <p role="status">{smartTrouble(trouble)}.</p>}
    </div>
  )

  return (
    <>
      <div
        className={cx(
          'note-to-log fixed inset-x-0 bottom-[calc(118px+env(safe-area-inset-bottom,0px))] z-40 flex justify-center pointer-events-none',
          'transition-[opacity,translate] duration-base ease-out',
          show ? 'opacity-100' : 'opacity-0 translate-y-1.5',
        )}
        aria-hidden={!show}
      >
        <Button
          className={cx('pl-3 pr-5', show && 'pointer-events-auto')}
          tabIndex={show ? 0 : -1}
          onClick={() => setOpened(found)}
        >
          <span className="flex items-center gap-2 tabular-nums">
            <WalletFace size={28} />
            {said} to log
          </span>
        </Button>
      </div>

      <ToLogSheet
        open={!!opened}
        onClose={close}
        title={`${entries.length} from this note`}
        entries={entries}
        days={list.days}
        day={list.day}
        reading={reading}
        after={after}
        onLogged={(done, skipped) => remember(settled([...done, ...skipped]))}
      />
      <SmartLoggingSheet
        open={asking}
        z={140}
        onClose={() => {
          setAsking(false)
          // Asked once here. Preferences has the switch.
          if (smart.signedIn) void smart.set(false)
        }}
        signedIn={smart.signedIn}
        onTurnOn={() => {
          setAsking(false)
          void smart.set(true)
        }}
        onSignIn={() => leaveThen(() => navigate('/settings/sync'))}
      />
    </>
  )
}
