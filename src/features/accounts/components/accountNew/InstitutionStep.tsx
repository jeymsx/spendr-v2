import { BrandTile } from '@/features/accounts/components/NewFields'
import { FILTERS } from '@/features/accounts/lib/newAccountFlow'
import Rail from '@/shared/ui/Rail'
import SearchField from '@/shared/ui/SearchField'

import type { NewAccountDraft } from '@/features/accounts/components/NewCardStyleStep'
import type { PhAccountPreset } from '@/features/accounts/lib/phAccounts'

export interface InstitutionStepProps {
  draft: NewAccountDraft
  set: (patch: Partial<NewAccountDraft>) => void
  setTouchedName: (touched: boolean) => void
  nameRef: React.RefObject<HTMLInputElement>
  touchedName: boolean
  nameProblem: string | null
  filter: string
  setFilter: (filter: string) => void
  visiblePresets: PhAccountPreset[]
  trimmed: string
  pickPreset: (preset: PhAccountPreset) => void
}

/** The new-account flow's first step: name it, or pick the institution. Part of ../AccountNew.tsx. */
export function InstitutionStep({
  draft,
  set,
  setTouchedName,
  nameRef,
  touchedName,
  nameProblem,
  filter,
  setFilter,
  visiblePresets,
  trimmed,
  pickPreset,
}: InstitutionStepProps) {
  return (
    <div className="mt-4">
      <div className="px-5">
        {/* The app's search bar, not a form field with a magnifier laid
            over it. It was the latter, which is why this screen read as
            something to fill in rather than something to search. */}
        <SearchField
          value={draft.name}
          /* Typing IS naming. The grid filters on the same value, so a
             name that matches an institution surfaces its logo to tap, and
             one that matches nothing is simply the name - no second field,
             no "or". Tapping a logo writes its name back into this field,
             which is what makes the two behaviours one control rather than
             two sharing a box.

             A colour already picked survives a rename, deliberately: it
             was chosen for the card, not for the name on it. */
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            set({ name: e.target.value })
            setTouchedName(true)
          }}
          placeholder="Search, or type any name"
          ref={nameRef}
          invalid={touchedName && !!nameProblem}
        />
      </div>

      {/* px-5, not px-1. This sits OUTSIDE the field's own px-5 wrapper -
          it is a sibling of that div, not a child - so px-1 put it 4px
          from the screen edge while the field it describes started at 20.
          Aligned to the field's border box rather than its text, which
          starts at 60px behind the search icon; an error indented under
          the icon would read as belonging to the icon. */}
      {touchedName && nameProblem && <p className="text-xs text-red-500 dark:text-red-400 mt-2 px-5">{nameProblem}</p>}

      {/* A filter row instead of four stacked sections. It scrolls
          sideways, so a narrow screen never wraps it into an orphan. */}
      {!draft.name && (
        <Rail className="mt-3 gap-2 px-5 pb-1">
          {FILTERS.map(f => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-12 font-semibold border
                press ${
                  filter === f.value
                    ? 'bg-primary/[0.14] border-primary/45 text-primary'
                    : 'bg-white dark:bg-white/[0.05] border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300'
                }`}
            >
              {f.label}
            </button>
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
                selected={trimmed === preset.name}
                onPick={pickPreset}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400 px-1">No match. Tap Continue to use this name.</p>
        )}
      </div>

      {/* Always reachable: the list will never cover every institution,
          and cash, envelopes and joint pots have no institution at all. */}
      {/* The manual-name field used to live here, under an "Or name it
          yourself" heading. It is the field at the top now - see its
          onChange. The error message moved up with it. */}
    </div>
  )
}
