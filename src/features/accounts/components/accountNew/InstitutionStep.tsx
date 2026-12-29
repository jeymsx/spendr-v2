import { BrandTile } from '@/features/accounts/components/NewFields'
import { BANK_MAX } from '@/features/accounts/lib/accountBank'
import { FILTERS } from '@/features/accounts/lib/newAccountFlow'
import Chip from '@/shared/ui/Chip'
import Rail from '@/shared/ui/Rail'
import SearchField from '@/shared/ui/SearchField'

import type { NewAccountDraft } from '@/features/accounts/components/NewCardStyleStep'
import type { PhAccountPreset } from '@/features/accounts/lib/phAccounts'

export interface InstitutionStepProps {
  draft: NewAccountDraft
  query: string
  search: (text: string) => void
  filter: string
  setFilter: (filter: string) => void
  visiblePresets: PhAccountPreset[]
  pickPreset: (preset: PhAccountPreset) => void
}

/**
 * The new-account flow's first step: which bank it is at. Part of ../AccountNew.tsx.
 *
 * The bank and nothing else - the logo, the colours, the kind of account. It
 * was also where the account was named, in the search box, so a bank you
 * already used was a name you already had and there was no second account to be
 * made at it. The name is asked for on the next step now, and nothing here can
 * be taken.
 */
export function InstitutionStep({
  draft,
  query,
  search,
  filter,
  setFilter,
  visiblePresets,
  pickPreset,
}: InstitutionStepProps) {
  return (
    <div className="mt-4">
      <div className="px-5">
        {/* The app's search bar, not a form field with a magnifier laid
            over it. It was the latter, which is why this screen read as
            something to fill in rather than something to search. */}
        <SearchField
          value={query}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => search(e.target.value)}
          onClear={() => search('')}
          placeholder="Search banks, or type another"
          maxLength={BANK_MAX}
        />
      </div>

      {/* A filter row instead of four stacked sections. It scrolls
          sideways, so a narrow screen never wraps it into an orphan. */}
      {!query && (
        <Rail className="mt-1.5 gap-2 px-5 py-1.5">
          {FILTERS.map(f => (
            <Chip key={f.value} size="sm" on={filter === f.value} onClick={() => setFilter(f.value)}>
              {f.label}
            </Chip>
          ))}
        </Rail>
      )}

      <div className="px-5 mt-4">
        {visiblePresets.length > 0 ? (
          <div className="grid grid-cols-5 gap-x-2 gap-y-3.5">
            {visiblePresets.map(preset => (
              <BrandTile
                key={preset.name + preset.group}
                preset={preset}
                selected={draft.preset === preset.name}
                onPick={pickPreset}
              />
            ))}
          </div>
        ) : (
          /* The list will never have every bank, and the button under this
             says what it will do with the one that was typed. */
          <p className="text-sm text-slate-500 dark:text-slate-400 px-1">
            Not on the list. You can still use it, without a logo.
          </p>
        )}
      </div>
    </div>
  )
}
