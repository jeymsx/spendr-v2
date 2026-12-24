import { countAsSpending } from '@/features/payday/lib/countAsSpending'
import { figuresFor, leftRows, leftWords, plainMoney, untilWords } from '@/features/payday/lib/leftWords'
import { useToast } from '@/shared/providers/ToastContext'
import ListRow from '@/shared/ui/ListRow'
import SheetList from '@/shared/ui/SheetList'
import TextButton from '@/shared/ui/TextButton'

import PaydayTile from './PaydayTile'

import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'
import type { Account } from '@/types'

export interface LeftRowsProps {
  l: LeftToSpend
}

/**
 * What left to spend is made of: the money there is, everything that comes
 * off it, and what that leaves. The figures are signed, so the column adds up
 * to the last line as it is read.
 */
export function LeftRows({ l }: LeftRowsProps) {
  const rows = leftRows(l)
  const say = figuresFor([...rows.map(r => r.amount), l.left])
  const signed = (v: number) => (v < 0 ? `−${say(-v)}` : `+${say(v)}`)
  return (
    <>
      {rows.map(r => (
        <ListRow
          key={r.key}
          tile={<PaydayTile kind={r.kind} name={r.title} />}
          title={r.title}
          sub={r.sub}
          value={r.kind === 'money' && r.amount >= 0 ? say(r.amount) : signed(r.amount)}
          line
        />
      ))}
      <ListRow
        tile={<PaydayTile kind="left" />}
        title="Left to spend"
        sub="Cash and cards together"
        value={l.left < 0 ? signed(l.left) : say(l.left)}
        valueTone={l.left < 0 ? 'warn' : 'plain'}
      />
    </>
  )
}

/**
 * What is not in it, and why: an account that is lived on but counts as
 * savings, with the one tap that counts it, and a currency with no rate.
 */
export function LeftOut({ l }: LeftRowsProps) {
  const { showToast } = useToast()
  const count = async (account: Account) => {
    await countAsSpending(account)
    showToast(`${account.name} now counts as spending`)
  }
  return (
    <>
      {l.uncounted.map(({ account, pay }) => (
        <ListRow
          key={account.id ?? account.name}
          tile={<PaydayTile kind="savings" />}
          title={`${account.name} is not in it`}
          sub={pay ? 'Your pay lands there, but it counts as savings' : 'You spend from it, but it counts as savings'}
          subLines={2}
          action={
            <TextButton onClick={() => count(account)} aria-label={`Count ${account.name} as spending`}>
              Count it
            </TextButton>
          }
        />
      ))}
      {l.missing.length > 0 && (
        <p className="px-4 py-2 text-12 text-slate-500 dark:text-slate-400 text-pretty">
          {l.missing.join(' and ')} is not in it, because there is no rate for it yet.
        </p>
      )}
    </>
  )
}

/** The figure, said in a line, and what it is made of: in a sheet on the phone, a popover on a computer. */
export default function LeftBreakdown({ l }: LeftRowsProps) {
  const words = leftWords(l)
  const until = untilWords(l.period)
  return (
    <>
      <p className="text-15 leading-snug text-slate-800 dark:text-white text-pretty">
        <span className="font-bold tabular-nums">{plainMoney(words.value)}</span>{' '}
        {words.label === 'short' ? `short ${until}` : `to spend ${until}`}
      </p>
      <p className="mt-1 mb-2 text-12 text-slate-500 dark:text-slate-400 tabular-nums text-pretty">{words.line}</p>
      <SheetList>
        <LeftRows l={l} />
        <LeftOut l={l} />
      </SheetList>
    </>
  )
}
