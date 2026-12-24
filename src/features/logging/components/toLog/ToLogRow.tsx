import CategoryTile from '@/features/categories/components/CategoryTile'
import { categoryFor, categoryOf, titleOf } from '@/features/logging/lib/toLog/entry'
import { amountWords, moneyWords } from '@/features/logging/lib/toLog/list'
import { IconTransferUI } from '@/shared/components/Icons'
import { ACCENT } from '@/shared/lib/tones'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'

import { shortDay } from './days'

import type { ToLog } from '@/features/logging/lib/toLog/entry'
import type { ListItem } from '@/features/logging/lib/toLog/list'
import type { Category } from '@/types'

export function ToLogTile({ entry, categories }: { entry: ToLog; categories: Category[] }) {
  if (entry.type === 'transfer') {
    return (
      <CategoryTile color={ACCENT}>
        <IconTransferUI size={18} />
      </CategoryTile>
    )
  }
  return <CategoryTile cat={categoryFor(entry, categories)} />
}

/** The second line: where it is filed and what paid, or what is in the way. */
function about({ entry: e, waiting }: ListItem, categories: Category[], day: string): string {
  if (waiting === 'skip') return 'Skipped'
  if (waiting === 'already') return 'Looks logged already'
  if (waiting === 'rate') return 'No rate yet. Log it from Transfer'
  if (e.unknownAccount && !e.account) return `No account called “${e.unknownAccount}”`
  const where =
    e.type === 'transfer'
      ? `${e.account ?? 'From'} to ${e.toAccount ?? 'where to?'}${e.fee ? ` · ${moneyWords(e.fee, e.account)} fee` : ''}`
      : [categoryOf(e, categories), e.account, e.tags?.map(t => `#${t}`).join(' ')].filter(Boolean).join(' · ')
  return e.day && e.day !== day ? `${where} · ${shortDay(e.day)}` : where
}

export interface ToLogRowProps {
  item: ListItem
  categories: Category[]
  /** The list's own day: one that differs says so. */
  day: string
  /** Smart reading is reading its line. */
  reading?: boolean
  onOpen: () => void
  line?: boolean
}

/** One thing to log. Whatever it still needs is the button at its end, which opens the same place. */
export default function ToLogRow({ item, categories, day, reading = false, onOpen, line }: ToLogRowProps) {
  const { entry, waiting } = item
  const title = titleOf(entry, categories)
  const ask =
    waiting === 'amount'
      ? entry.amounts
        ? 'Choose amount'
        : 'Add amount'
      : waiting === 'toAccount' || (waiting === 'account' && entry.unknownAccount)
        ? 'Choose account'
        : null
  return (
    <ListRow
      line={line}
      onClick={onOpen}
      busy={reading}
      dim={waiting === 'skip'}
      tile={<ToLogTile entry={entry} categories={categories} />}
      title={title}
      sub={reading ? 'Reading this one' : about(item, categories, day)}
      value={ask || reading ? undefined : amountWords(entry)}
      valueTone={waiting && waiting !== 'account' ? 'quiet' : entry.type === 'inflow' ? 'in' : 'plain'}
      action={
        ask && !reading ? (
          <Button variant="tint" size="sm" className="px-4" aria-label={`${ask}: ${title}`} onClick={onOpen}>
            {ask}
          </Button>
        ) : undefined
      }
    />
  )
}
