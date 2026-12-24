import { useMemo, useState } from 'react'

import useLeftToSpend from '@/features/payday/hooks/useLeftToSpend'
import { addDays, isoDay } from '@/features/payday/lib/days'
import { billsTitle, figuresFor, leftWords, plainMoney, shortDay, untilWords } from '@/features/payday/lib/leftWords'
import { cardOptions, withCard } from '@/features/payday/lib/paydayPlan'
import { savePaydayPlan } from '@/features/payday/lib/paydayPlanStore'
import { planLead, planRows, savingsHome } from '@/features/payday/lib/planWords'
import { useTable } from '@/shared/hooks/useTable'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'
import TextButton from '@/shared/ui/TextButton'

import PaydayTile from '../PaydayTile'

import CardPaySheet from './CardPaySheet'
import PlanBar from './PlanBar'
import PlanBillsSheet from './PlanBillsSheet'
import PlanDate from './PlanDate'
import PlanLineSheet from './PlanLineSheet'
import PlanMoneySheet from './PlanMoneySheet'
import PlanSavingsSheet from './PlanSavingsSheet'

import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'
import type { PlanAnswers } from '@/features/payday/lib/paydayPlan'
import type { PlanRow } from '@/features/payday/lib/planWords'

/**
 * "Plan this payday": what comes off the salary before the rest is yours.
 *
 * Every line is already filled in, from the last plan and from what the app
 * knows, so most paydays it is one press. It moves no money and logs nothing:
 * it decides the number on Home, and says so nowhere, because the sheet is
 * made of that number.
 */
export interface PlanSheetProps {
  open: boolean
  onClose: () => void
}

export default function PlanSheet({ open, onClose }: PlanSheetProps) {
  // A fresh one each time, so a plan left halfway is not there the next time.
  const [visit, setVisit] = useState(0)
  const [was, setWas] = useState(open)
  if (was !== open) {
    setWas(open)
    if (open) setVisit(v => v + 1)
  }
  return visit > 0 || open ? <Plan key={visit} open={open} onClose={onClose} /> : null
}

/** Which line is being changed; `n` gives each opening its own fresh sheet. */
interface Editing {
  row: PlanRow['kind']
  id?: string
  open: boolean
  n: number
}

function Plan({ open, onClose }: PlanSheetProps) {
  const [trying, setTrying] = useState<PlanAnswers | null>(null)
  const [until, setUntil] = useState<string | null>(null)
  const l = useLeftToSpend(trying, until)
  const base = useBaseCurrency()
  const { showToast } = useToast()
  const accounts = useTable('accounts')
  const transactions = useTable('transactions')
  const home = useMemo(() => savingsHome(accounts ?? [], transactions ?? []), [accounts, transactions])
  const [editing, setEditing] = useState<Editing | null>(null)
  const [saving, setSaving] = useState(false)
  if (!l) return null

  const rows = planRows(l, home)
  const say = figuresFor(rows.map(r => r.amount))
  const words = leftWords(l)
  const change = (patch: Partial<PlanAnswers>) => setTrying({ ...l.answers, ...patch })
  const edit = (row: PlanRow['kind'], id?: string) => setEditing(e => ({ row, id, open: true, n: (e?.n ?? 0) + 1 }))
  const doneEditing = () => setEditing(e => e && { ...e, open: false })

  /* A later payday can come after a card is due, and then halves no longer
     pay it in time: it goes back to all of it, which the row then says. */
  const pickDate = (day: string) => {
    setUntil(day)
    const at = new Date(`${day}T00:00:00`)
    let cards = l.answers.cards
    for (const c of l.cards)
      if (
        cards[c.key]?.choice === 'half' &&
        c.toPay &&
        cardOptions(c.toPay, at).some(o => o.choice === 'half' && o.why)
      )
        cards = withCard(cards, c.key, null)
    if (cards !== l.answers.cards) change({ cards })
  }

  const save = async () => {
    setSaving(true)
    try {
      await savePaydayPlan(l, base)
      onClose()
      showToast('Plan saved')
    } catch (e) {
      console.error('[Payday] plan save failed:', e)
      showToast('Could not save the plan. Try again.', 'error')
      setSaving(false)
    }
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        z={110}
        dismissible={!saving}
        unsaved={trying !== null || until !== null}
        title="Plan this payday"
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
              {l.period.planned ? 'Cancel' : 'Not now'}
            </Button>
            <Button className="flex-[1.6]" onClick={save} loading={saving} disabled={saving}>
              Use this plan
            </Button>
          </div>
        }
      >
        <p className="text-15 leading-snug text-slate-800 dark:text-white">
          <span className={`font-bold tabular-nums ${words.short ? 'text-amber-600 dark:text-amber-400' : ''}`}>
            {plainMoney(words.value)}
          </span>{' '}
          {words.label === 'short' ? 'short until' : 'to spend until'} <UntilDate l={l} onChange={pickDate} />
        </p>
        <p className="mt-1 text-12 text-slate-500 dark:text-slate-400 tabular-nums">{planLead(l)}</p>
        <PlanBar rows={rows} />
        <SheetList>
          {rows.map(r => (
            <ListRow
              key={r.key}
              tile={<PaydayTile kind={r.kind} name={r.title} />}
              title={r.title}
              sub={r.sub}
              value={
                r.kind === 'savings' && l.answers.savings <= 0
                  ? 'None'
                  : r.amount < -0.005
                    ? `${r.kind === 'left' ? '−' : '+'}${say(-r.amount)}`
                    : say(r.amount)
              }
              valueTone={
                r.kind === 'left' && r.amount < -0.005
                  ? 'warn'
                  : r.kind === 'savings' && l.answers.savings <= 0
                    ? 'quiet'
                    : 'plain'
              }
              onClick={r.opens ? () => edit(r.kind, r.card?.key ?? r.line?.id) : undefined}
              opens={r.opens}
              line={r.kind !== 'left'}
            />
          ))}
        </SheetList>
        <TextButton className="mt-3 mb-1" onClick={() => edit('line')}>
          Add another line
        </TextButton>
      </Sheet>
      {editing && <Editor key={editing.n} l={l} editing={editing} onClose={doneEditing} change={change} />}
    </>
  )
}

interface UntilDateProps {
  l: LeftToSpend
  onChange: (day: string) => void
}

function UntilDate({ l, onChange }: UntilDateProps) {
  const now = new Date()
  const { period } = l
  return (
    <PlanDate
      value={isoDay(period.until)}
      min={isoDay(addDays(now, 1))}
      max={isoDay(addDays(now, 180))}
      onChange={onChange}
    >
      {period.kind === 'window' ? shortDay(period.until) : untilWords(period, now).replace(/^until /, '')}
    </PlanDate>
  )
}

interface EditorProps {
  l: LeftToSpend
  editing: Editing
  onClose: () => void
  change: (patch: Partial<PlanAnswers>) => void
}

/** The sheet for the line that was pressed. */
function Editor({ l, editing, onClose, change }: EditorProps) {
  const { open, id } = editing
  const { answers } = l
  switch (editing.row) {
    case 'money':
      return (
        <PlanMoneySheet
          open={open}
          onClose={onClose}
          money={l.money}
          before={l.before}
          keep={l.keep}
          onKeep={keep => change({ keep })}
        />
      )
    case 'bills':
      return <PlanBillsSheet open={open} onClose={onClose} title={billsTitle(l.period)} bills={l.bills} />
    case 'savings':
      return (
        <PlanSavingsSheet
          open={open}
          onClose={onClose}
          savings={answers.savings}
          saved={l.saved}
          onSavings={savings => change({ savings })}
        />
      )
    case 'line': {
      const line = answers.lines.find(x => x.id === id) ?? null
      return (
        <PlanLineSheet
          open={open}
          onClose={onClose}
          line={line}
          onSave={next =>
            change({
              lines: line
                ? answers.lines.map(x => (x.id === line.id ? { ...x, ...next } : x))
                : [...answers.lines, { id: crypto.randomUUID(), ...next }],
            })
          }
          onRemove={() => change({ lines: answers.lines.filter(x => x.id !== id) })}
        />
      )
    }
    case 'card': {
      const card = l.cards.find(c => c.key === id)
      return card?.toPay ? (
        <CardPaySheet
          open={open}
          onClose={onClose}
          card={card}
          toPay={card.toPay}
          until={l.period.until}
          onPick={entry => change({ cards: withCard(answers.cards, card.key, entry) })}
        />
      ) : null
    }
    default:
      return null
  }
}
