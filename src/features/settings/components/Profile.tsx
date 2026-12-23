import { useState } from 'react'

import db from '@/db/db'
import CurrencyPickerSheet from '@/shared/components/CurrencyPickerSheet'
import DiscardSheet from '@/shared/components/DiscardSheet'
import SubPage from '@/shared/components/SubPage'
import { useBack } from '@/shared/hooks/useBack'
import { useLeaveGuard } from '@/shared/hooks/useBackGuard'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { currencyOf, symbolOf } from '@/shared/lib/money/currency'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import { fieldFrame } from '@/shared/ui/Field'
import RowChevron from '@/shared/ui/RowChevron'
import SectionLabel from '@/shared/ui/SectionLabel'

import { inputClass } from './Shared'

interface ProfileFormProps {
  displayName: string
  currency: string
}

/** Your name and the ledger's currency. */
function ProfileForm({ displayName: initName, currency: initCurrency }: ProfileFormProps) {
  const back = useBack()
  const { showToast } = useToast()
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState(initName)
  const [currency, setCurrency] = useState(initCurrency)
  const [pickerOpen, setPickerOpen] = useState(false)

  /* Whether leaving would lose something (shared/hooks/useBackGuard.ts): the name
     or the currency moved from what was saved. */
  const dirty = !saving && (name.trim() !== initName.trim() || currency !== initCurrency)
  const leaveGuard = useLeaveGuard(dirty, back)

  async function handleSave() {
    setSaving(true)
    try {
      /* Stamped, like every other preference write: pullPreferences takes
         the newer of the two sides and cannot do that without a time. */
      const now = new Date().toISOString()
      await db.meta.put({ key: 'displayName', value: name.trim(), updatedAt: now })
      await db.meta.put({ key: 'currency', value: currency, updatedAt: now })
      leaveGuard.leave(back)
    } catch (e) {
      console.error('[Profile] save failed:', e)
      showToast('Could not save your profile. Try again.', 'error')
      setSaving(false)
    }
  }

  return (
    <>
      <SubPage title="Edit profile" onBack={saving ? () => {} : leaveGuard.tryLeave}>
        <div className="px-5 pt-2">
          <SectionLabel>Display name</SectionLabel>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Your name"
            maxLength={40}
            className={inputClass()}
          />

          {/* The preference has existed since the first sync and nothing ever
            offered a way to set it - every ledger in the wild says PHP because
            that is the literal the code wrote. This is that control.

            A row that opens a picker rather than an input: the frame is the
            same fieldFrame every other non-input "field" in this app wears
            (the account row, the date row, the category row), so it reads as
            part of the form and not as a button stuck under it. */}
          <SectionLabel className="mt-5">Currency</SectionLabel>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            disabled={saving}
            className={`${fieldFrame()} press press-fade w-full text-left active:bg-slate-50 dark:active:bg-primary/[0.12]`}
          >
            <span className="w-7 shrink-0 text-15 font-semibold text-slate-700 dark:text-white" aria-hidden="true">
              {symbolOf(currency)}
            </span>
            <span className="flex-1 min-w-0 text-sm font-medium text-slate-800 dark:text-white truncate">
              {currencyOf(currency).name}
            </span>
            <span className="shrink-0 text-xs font-medium text-slate-400 dark:text-slate-500">{currency}</span>
            <RowChevron />
          </button>

          {/* What changing it does and does not do. Somebody switching to
            dollars is entitled to know their 1,036 rows are not being
            converted behind their back - the figures are the figures, and
            this is the mark drawn in front of them. */}
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-snug">
            Changing it doesn&apos;t convert past entries.
          </p>

          <Button className="mt-8" block onClick={handleSave} disabled={!dirty} loading={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </SubPage>
      <DiscardSheet open={leaveGuard.asking} onKeep={leaveGuard.keep} onDiscard={leaveGuard.discard} />

      <CurrencyPickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selected={currency}
        onSelect={setCurrency}
        z={100}
        hint="Accounts in other currencies set their own."
      />
    </>
  )
}

/**
 * The route at /settings/profile.
 *
 * Reads its own initial values rather than taking them as props: it is
 * reached by URL, so there is no parent holding them - and a page that
 * depends on having been opened from somewhere in particular is a page that
 * breaks on a refresh or a back button.
 */
export function ProfilePage() {
  const meta = useLiveQuery(() => db.meta.toArray(), [], undefined)
  // Undefined until Dexie answers. Rendering the form against defaults first
  // would flash "PHP" at somebody whose ledger is in dollars.
  if (meta === undefined) return <div className="pb-page" />

  const displayName = (meta.find(m => m.key === 'displayName')?.value ?? '') as string
  const currency = (meta.find(m => m.key === 'currency')?.value ?? 'PHP') as string

  return <ProfileForm displayName={displayName} currency={currency} />
}
