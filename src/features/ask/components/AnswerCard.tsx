import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'

import { useAdvice } from '@/features/ask/hooks/useAdvice'
import { act, writes } from '@/features/ask/lib/act'
import { ADVICE_DOES, ADVICE_SENDS } from '@/features/ask/lib/advice/advice'
import { setDone, takeBack } from '@/features/ask/lib/talk'
import { money, plural } from '@/features/ask/lib/words'
import CategoryTile from '@/features/categories/components/CategoryTile'
import SmartLoggingSheet from '@/features/logging/components/SmartLoggingSheet'
import { useSmartLogging } from '@/features/logging/hooks/useSmartLogging'
import { useRollover, useTable } from '@/shared/hooks/useTable'
import { leaveThen } from '@/shared/lib/backGuard'
import { ACCENT, MONEY_IN } from '@/shared/lib/tones'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import ListRow from '@/shared/ui/ListRow'
import RowChevron from '@/shared/ui/RowChevron'

import AskGlyph from './Glyphs'
import LogCard from './LogCard'

import type { Action, Change, Fact, Glyph, Offer } from '@/features/ask/lib/answer'
import type { Spendrs } from '@/features/ask/lib/talk'
import type { Category } from '@/types'

/** The done and undone of a card, with its own way of saying so when it fails. */
function useDoing(message: Spendrs) {
  const { showToast } = useToast()
  const carryAll = !!useRollover()
  const [busy, setBusy] = useState(false)
  const run = async (what: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    try {
      await what()
    } catch (e) {
      console.error('[Ask Spendr] could not do that:', e)
      showToast('That didn’t work. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    make: (key: string, action: Action, more: { kept?: string[]; said?: string } = {}) =>
      run(async () => {
        if (!writes(action)) return
        setDone(message.id, key, { undo: await act(action, { now: new Date(), carryAll }), ...more })
      }),
    undo: (key: string) =>
      run(async () => {
        await message.done[key]?.undo?.()
        setDone(message.id, key, null)
      }),
  }
}

const ADVICE_SHEET = { title: 'Turn on advice?', does: ADVICE_DOES, sends: ADVICE_SENDS }

const GlyphTile = ({ name, done = false }: { name: Glyph; done?: boolean }) => (
  <CategoryTile color={done ? MONEY_IN : ACCENT}>
    <AskGlyph name={done ? 'check' : name} />
  </CategoryTile>
)

/** Asks to turn smart reading on, or advice, then asks the question that wanted it again. */
function SmartOffer({
  id,
  what,
  question,
  onAsk,
  onClose,
}: {
  what: 'smart' | 'advice'
  /** The answer that is offering it. */
  id: number
  question: string
  onAsk: (q: string) => void
  onClose: () => void
}) {
  const navigate = useNavigate()
  const smart = useSmartLogging()
  const advice = useAdvice()
  const { on, signedIn, set } = what === 'advice' ? advice : smart
  const [chosen, setChosen] = useState(false)
  // Asked again only once the choice has come back from the database, or it would be asked with it still off.
  const go = chosen && on
  useEffect(() => {
    if (!go) return
    const t = setTimeout(() => {
      onClose()
      takeBack(id)
      onAsk(question)
    })
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go])
  return createPortal(
    <SmartLoggingSheet
      open={!chosen}
      onClose={onClose}
      about={what === 'advice' ? ADVICE_SHEET : undefined}
      signedIn={signedIn}
      onTurnOn={() => {
        setChosen(true)
        void set(true)
      }}
      onSignIn={() => leaveThen(() => navigate('/settings/sync'))}
    />,
    document.body,
  )
}

/** Rows with a button each. Pressed, a row says what it did and offers the way back. */
function Offers({ offers, message, onAsk }: { offers: Offer[]; message: Spendrs; onAsk: (q: string) => void }) {
  const navigate = useNavigate()
  const [smart, setSmart] = useState<{ what: 'smart' | 'advice'; question: string } | null>(null)
  const { busy, make, undo } = useDoing(message)
  const press = (o: Offer) => {
    if (o.action.do === 'open') navigate(o.action.to)
    else if (o.action.do === 'smart' || o.action.do === 'advice')
      setSmart({ what: o.action.do, question: o.action.question })
    else if (o.action.do === 'form')
      navigate('/expense', { state: { prefill: { description: o.action.what, amount: o.action.amount } } })
    else make(o.id, o.action)
  }
  const rows = offers.map((o, i) => {
    const done = message.done[o.id]
    return (
      <ListRow
        key={o.id}
        line={i < offers.length - 1}
        tile={<GlyphTile name={o.icon} done={!!done} />}
        title={done ? (o.done?.title ?? o.title) : o.title}
        sub={done ? (o.done?.note ?? o.note) : o.note}
        action={
          <Button
            size="sm"
            variant={done ? 'secondary' : 'tint'}
            className="min-w-19 px-4"
            disabled={busy}
            aria-label={`${done ? 'Undo' : o.label}: ${o.title}`}
            onClick={() => (done ? undo(o.id) : press(o))}
          >
            {done ? 'Undo' : o.label}
          </Button>
        }
      />
    )
  })
  return (
    <>
      {rows}
      {smart !== null && (
        <SmartOffer
          id={message.id}
          what={smart.what}
          question={smart.question}
          onAsk={onAsk}
          onClose={() => setSmart(null)}
        />
      )}
    </>
  )
}

function Tick({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-quick ${
        on ? 'bg-primary text-on-primary' : 'inset-ring-[1.5px] inset-ring-slate-300 dark:inset-ring-white/25'
      }`}
    >
      {on && <AskGlyph name="check" size={15} />}
    </span>
  )
}

/** Several limits changed together, each with a tick, and one Undo. */
function Changes({ changes, message, last }: { changes: Change[]; message: Spendrs; last: boolean }) {
  const categories = useTable('categories', []) as Category[]
  const { busy, make, undo } = useDoing(message)
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const done = message.done.card
  const one = changes.length === 1
  const rows = done ? changes.filter(c => done.kept?.includes(c.category)) : changes
  const picked = changes.filter(c => !off.has(c.category))

  const toggle = (name: string) =>
    setOff(was => {
      const next = new Set(was)
      if (!next.delete(name)) next.add(name)
      return next
    })

  return (
    <>
      {rows.map((c, i) => {
        const on = !!done || !off.has(c.category)
        return (
          <ListRow
            key={c.category}
            line={i < rows.length - 1}
            dim={!on}
            tile={<CategoryTile cat={categories.find(x => x.name === c.category) ?? { name: c.category }} />}
            title={c.category}
            sub={c.note}
            role={one || done ? undefined : 'checkbox'}
            aria-checked={one || done ? undefined : on}
            onClick={one || done ? undefined : () => toggle(c.category)}
            right={
              <span className="flex items-center gap-3.5">
                <span className="text-right">
                  <span className="block text-15 font-semibold tabular-nums text-slate-900 dark:text-white">
                    {money(c.to)}
                  </span>
                  <span className="block text-12 tabular-nums text-slate-500 dark:text-slate-400">
                    {c.from > 0 ? `from ${money(c.from)}` : 'new'}
                  </span>
                </span>
                {!one && !done && <Tick on={on} />}
              </span>
            }
          />
        )
      })}
      <div className="p-3">
        <Button
          block
          size="sm"
          variant={done ? 'secondary' : last ? 'primary' : 'tint'}
          disabled={busy || (!done && !picked.length)}
          onClick={() =>
            done
              ? undo('card')
              : make(
                  'card',
                  { do: 'limits', limits: picked.map(c => ({ category: c.category, to: c.to })) },
                  {
                    kept: picked.map(c => c.category),
                    said:
                      picked.length === 1
                        ? `Done. ${picked[0].category} is at **${money(picked[0].to)}** now.`
                        : `Done. ${plural(picked.length, 'limit')} changed.`,
                  },
                )
          }
        >
          {done
            ? 'Undo'
            : one
              ? 'Change this limit'
              : picked.length
                ? `Make ${picked.length === 1 ? 'this change' : `these ${picked.length} changes`}`
                : 'Pick at least one'}
        </Button>
      </div>
    </>
  )
}

function Facts({
  facts,
  more,
  open = false,
}: {
  facts: Fact[]
  more?: { label: string; to: string }
  /** Something comes under them, so the last has a line too. */
  open?: boolean
}) {
  const navigate = useNavigate()
  const categories = useTable('categories', []) as Category[]
  return (
    <>
      {facts.map((f, i) => (
        <ListRow
          key={f.id}
          line={open || i < facts.length - 1}
          onClick={f.to ? () => navigate(f.to!) : undefined}
          tile={
            f.category ? (
              <CategoryTile cat={categories.find(c => c.name === f.category) ?? { name: f.category }} />
            ) : (
              <GlyphTile name={f.icon ?? 'chart'} />
            )
          }
          title={f.title}
          sub={f.note}
          value={f.value}
          right={f.to && !f.value ? <RowChevron /> : undefined}
        />
      ))}
      {more && (
        <div className="p-3 pt-2">
          <Button block size="sm" variant="secondary" onClick={() => navigate(more.to)}>
            {more.label}
          </Button>
        </div>
      )}
    </>
  )
}

/**
 * The card under an answer: things to do, limits to change, figures, or
 * entries to log. Only the last one has a filled button, so a screen of
 * them still asks for one thing.
 */
export default function AnswerCard({
  message,
  last,
  onAsk,
}: {
  message: Spendrs
  last: boolean
  onAsk: (question: string) => void
}) {
  const { card } = message.answer
  if (!card) return null
  return (
    <Card padding="none" className="overflow-hidden shrink-0">
      {card.kind === 'offers' && <Offers offers={card.offers} message={message} onAsk={onAsk} />}
      {card.kind === 'changes' && <Changes changes={card.changes} message={message} last={last} />}
      {card.kind === 'facts' && (
        <>
          <Facts facts={card.facts} more={card.more} open={!!card.offers?.length} />
          {!!card.offers?.length && <Offers offers={card.offers} message={message} onAsk={onAsk} />}
        </>
      )}
      {card.kind === 'log' && <LogCard text={card.text} message={message} last={last} />}
    </Card>
  )
}
