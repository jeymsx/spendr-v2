import { useId, useState } from 'react'

import { deleteTag, renameTag, restoreTag, saveTrip } from '@/db/tags'
import { tripFor } from '@/features/tags/lib/tags'
import { useTable } from '@/shared/hooks/useTable'
import { getBaseCurrency } from '@/shared/lib/money/money'
import { moneyChangeHandler, numToMoneyStr, parseMoney } from '@/shared/lib/money/moneyInput'
import { normalizeTag, TAG_MAX } from '@/shared/lib/tagWords'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import DateField from '@/shared/ui/DateField'
import Field from '@/shared/ui/Field'
import MoneyField from '@/shared/ui/MoneyField'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'
import Switch from '@/shared/ui/Switch'

export interface TripSheetProps {
  open: boolean
  onClose: () => void
  /** The tag being edited; null for a new one. */
  tag: string | null
  /** Its name once saved, which may not be the one it had. */
  onSaved?: (tag: string) => void
  onDeleted?: () => void
}

/**
 * A tag's name, and what makes it a trip: the days it is on, and what it may
 * cost. Both can be left out, and then it is a tag again.
 */
export default function TripSheet({ open, onClose, tag, onSaved, onDeleted }: TripSheetProps) {
  const uid = useId()
  const { showToast } = useToast()
  const trips = useTable('trips', [])
  const transactions = useTable('transactions', [])
  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [budget, setBudget] = useState('')
  const [outside, setOutside] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Filled in each time it opens, and never while it is being typed into.
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      const trip = tag ? tripFor(trips, tag) : null
      setName(tag ?? '')
      setStart(trip?.start ?? '')
      setEnd(trip?.end ?? '')
      setBudget(trip?.budget ? numToMoneyStr(trip.budget, trip.currency ?? getBaseCurrency()) : '')
      setOutside(trip?.outside !== false)
      setError(null)
      setSaving(false)
    }
  }

  const word = normalizeTag(name)
  const taken =
    !!word && word !== tag && (!!tripFor(trips, word) || (transactions ?? []).some(t => t.tags?.includes(word)))
  const isTrip = !!start || !!end || parseMoney(budget) > 0

  async function save() {
    if (!word) {
      setError(name.trim() ? 'Use letters and numbers' : 'Give it a name')
      return
    }
    if (!tag && !isTrip) {
      setError('Add its dates or a budget')
      return
    }
    setSaving(true)
    try {
      const now = tag && word !== tag ? await renameTag(tag, word) : word
      await saveTrip(now, { start: start || end, end: end || start, budget: parseMoney(budget), outside })
      onClose()
      showToast(tag ? 'Saved' : `#${now} is ready`)
      onSaved?.(now)
    } catch (e) {
      console.error('[TripSheet] save failed:', e)
      showToast('Could not save that. Try again.', 'error')
      setSaving(false)
    }
  }

  async function remove() {
    if (!tag) return
    setSaving(true)
    try {
      const was = await deleteTag(tag)
      onClose()
      showToast(`#${tag} deleted. Its transactions are still here.`, 'success', {
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            await restoreTag(tag, was)
            showToast(`#${tag} put back`)
          } catch (e) {
            console.error('[TripSheet] undo failed:', e)
            showToast('Could not undo that. Try again.', 'error')
          }
        },
      })
      onDeleted?.()
    } catch (e) {
      console.error('[TripSheet] delete failed:', e)
      showToast('Could not delete that. Try again.', 'error')
      setSaving(false)
    }
  }

  return (
    <Sheet
      unsaved="typed"
      open={open}
      onClose={onClose}
      title={tag ? `Edit #${tag}` : 'New trip'}
      footer={
        <div className="flex gap-3">
          {tag && (
            <Button variant="dangerTint" className="flex-1" onClick={remove} disabled={saving}>
              Delete
            </Button>
          )}
          <Button className="flex-[2]" onClick={save} disabled={saving}>
            {tag ? 'Save changes' : 'Create trip'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <Field
          label="Name"
          value={name}
          maxLength={TAG_MAX + 8}
          placeholder="baguio"
          autoCapitalize="none"
          autoCorrect="off"
          left="#"
          error={error}
          hint={taken ? `You have #${word} already. They become one.` : 'Put it on an expense with #'}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            setName(e.target.value)
            setError(null)
          }}
        />
        <div>
          <div>
            <SectionLabel htmlFor={`${uid}-start`}>Starts</SectionLabel>
            <DateField
              id={`${uid}-start`}
              label="Starts"
              value={start}
              onChange={d => {
                setStart(d)
                if (end && d > end) setEnd(d)
                setError(null)
              }}
              clearable
            />
          </div>
          <div className="mt-4">
            <SectionLabel htmlFor={`${uid}-end`}>Ends</SectionLabel>
            <DateField
              id={`${uid}-end`}
              label="Ends"
              value={end}
              min={start || undefined}
              onChange={d => {
                setEnd(d)
                setError(null)
              }}
              clearable
            />
          </div>
        </div>
        <div>
          <SectionLabel htmlFor={`${uid}-budget`}>Budget</SectionLabel>
          <MoneyField
            id={`${uid}-budget`}
            value={budget}
            onChange={moneyChangeHandler(v => {
              setBudget(v)
              setError(null)
            })}
          />
        </div>
        <div className="flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-14 font-semibold text-slate-800 dark:text-white">Leave out of monthly limits</p>
            <p className="mt-0.5 text-12 leading-snug text-slate-500 dark:text-slate-400 text-pretty">
              It still counts in what you spent.
            </p>
          </div>
          <Switch on={outside && isTrip} disabled={!isTrip} label="Leave out of monthly limits" onChange={setOutside} />
        </div>
      </div>
    </Sheet>
  )
}
