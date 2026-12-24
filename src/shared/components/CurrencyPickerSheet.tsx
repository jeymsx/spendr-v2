import { useMemo, useState } from 'react'

import useRates from '@/shared/hooks/useRates'
import { CURRENCY_CODES, currencyName } from '@/shared/lib/money/currency'
import ListRow from '@/shared/ui/ListRow'
import SearchField from '@/shared/ui/SearchField'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import CurrencyFlag from './CurrencyFlag'

/**
 * Which currency, from the twenty-two the app knows.
 *
 * ── Why a sheet and not a <select> ──
 *
 * A native select is the cheap answer and it is the wrong one here for a
 * reason specific to this list: what somebody is looking for is the SYMBOL. A
 * select row reads "USD - US Dollar" in the platform's own font, at the
 * platform's own size, with no way to show the "$" at the size that makes it
 * recognisable. Every other picker in this app is a sheet of rows, so this is
 * one too, and each row leads with the mark it will actually draw.
 *
 * ── The same sheet does both jobs ──
 *
 * The ledger's own currency, set once in Settings, and an individual account's
 * - the dollar account somebody holds alongside four peso ones. They are the
 * same question asked about a different scope, so they get the same list and
 * the same rows, and `hint` is what says which scope you are in.
 *
 * 52dvh, like the account picker, and for the same measured reason: it shows
 * five whole rows and half of the sixth, and the half row says "more below"
 * without a scrollbar. Long lists here are expected - twenty-two rows is a
 * flick, not a wall - so unlike the account picker this one does not try to
 * fit everything.
 */
export interface CurrencyPickerSheetProps {
  open: boolean
  onClose: () => void
  selected?: string | null
  onSelect: (code: string) => void
  hint?: React.ReactNode
  z?: number
}

export default function CurrencyPickerSheet({
  open,
  onClose,
  selected,
  onSelect,
  hint = null,
  z = 130,
}: CurrencyPickerSheetProps) {
  const pick = (code: string) => {
    onSelect(code)
    onClose()
    setQuery('')
  }

  const { table } = useRates()
  const [query, setQuery] = useState('')

  /* Everything the provider sends, which is a hundred and eighty - not the
     twenty-two the registry curates. Those twenty-two are the ones with a
     hand-written name and a flag; they were never meant to be the only
     currencies somebody is allowed to hold an account in.

     The registry is the fallback for a ledger that has never fetched a rate
     table, which is every peso-only one: better a short list than none. */
  const codes = useMemo(() => {
    const all = Object.keys(table?.rates ?? {})
    return (all.length ? all : CURRENCY_CODES).slice().sort()
  }, [table])

  const found = useMemo(() => {
    const q = query.trim().toUpperCase()
    if (!q) return codes
    return codes.filter(c => c.includes(q) || currencyName(c).toUpperCase().includes(q))
  }, [codes, query])

  return (
    <Sheet open={open} onClose={onClose} z={z} maxHeight="52dvh" title="Currency" ariaLabel="Select currency">
      <div>
        {hint && <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 leading-snug">{hint}</p>}

        {/* A search box, because a hundred and eighty rows is a list you
            query rather than one you scroll. */}
        <SearchField
          value={query}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
          onClear={() => setQuery('')}
          placeholder="Search a currency or code"
          className="mb-3"
        />
        <SheetList>
          {/* The flag, not the mark. A column of currency symbols is a column of
              glyphs you have to read; a flag is one you recognise, and several
              of them share a symbol anyway - four of the dollars in this list
              are "$". */}
          {found.map(code => (
            <ListRow
              key={code}
              onClick={() => pick(code)}
              picked={selected === code}
              tile={<CurrencyFlag code={code} size={30} />}
              title={currencyName(code)}
              sub={code}
            />
          ))}
        </SheetList>
      </div>
    </Sheet>
  )
}
