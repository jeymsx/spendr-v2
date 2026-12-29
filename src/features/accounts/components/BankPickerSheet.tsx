import { useState } from 'react'

import { BANK_MAX, BANKS } from '@/features/accounts/lib/accountBank'
import { stripInvisible } from '@/shared/lib/nameKey'
import Button from '@/shared/ui/Button'
import SearchField from '@/shared/ui/SearchField'
import Sheet from '@/shared/ui/Sheet'

import { BrandTile } from './NewFields'

import type { PhAccountPreset } from '@/features/accounts/lib/phAccounts'

export interface BankPickerSheetProps {
  open: boolean
  onClose: () => void
  /** The bank it is at now, '' for none. */
  selected: string
  /** The bank picked, and its tile when it is one the app knows. */
  onSelect: (bank: string, preset?: PhAccountPreset) => void
  /** Whether "No bank" would mean anything: not when the name itself says one. */
  canClear: boolean
}

/**
 * Which bank an account is at, changed after it was made.
 *
 * The same grid of tiles the New account flow opens with, so a bank is picked
 * the same way in both places. Any bank, however many accounts are at it.
 */
export default function BankPickerSheet({ open, onClose, selected, onSelect, canClear }: BankPickerSheetProps) {
  const [query, setQuery] = useState('')
  const typed = stripInvisible(query)
  const found = BANKS.filter(b => b.name.toLowerCase().includes(typed.toLowerCase()))
  const known = found.some(b => b.name.toLowerCase() === typed.toLowerCase())

  const pick = (bank: string, preset?: PhAccountPreset) => {
    onSelect(bank, preset)
    onClose()
    setQuery('')
  }

  return (
    <Sheet open={open} onClose={onClose} z={130} maxHeight="72dvh" title="Bank" ariaLabel="Pick a bank">
      <SearchField
        value={query}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
        onClear={() => setQuery('')}
        placeholder="Search banks, or type another"
        maxLength={BANK_MAX}
        className="mb-4"
      />
      {found.length > 0 && (
        <div className="grid grid-cols-5 gap-x-2 gap-y-3.5 p-0.5">
          {found.map(b => (
            <BrandTile
              key={b.name}
              preset={b}
              selected={selected.toLowerCase() === b.name.toLowerCase()}
              onPick={() => pick(b.name, b)}
            />
          ))}
        </div>
      )}
      {typed && !known && (
        <Button variant="tint" block className="mt-4" onClick={() => pick(typed)}>
          <span className="min-w-0 truncate">Use “{typed}”</span>
        </Button>
      )}
      {!typed && canClear && selected && (
        <Button variant="tint" block className="mt-4" onClick={() => pick('')}>
          No bank
        </Button>
      )}
    </Sheet>
  )
}
