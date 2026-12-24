import CategoryTile from '@/features/categories/components/CategoryTile'
import { apartWords, ideaWords, rowWords, sizeWords, triedWords } from '@/features/week/lib/weekWords'
import { IconCheckCircle, IconTarget } from '@/shared/components/Icons'
import { formatWhole } from '@/shared/lib/money/currency'
import { ACCENT, MONEY_IN, QUIET } from '@/shared/lib/tones'
import Divider from '@/shared/ui/Divider'
import SheetList from '@/shared/ui/SheetList'

import type { Week } from '@/features/week/hooks/useWeek'
import type { WeekLook } from '@/features/week/lib/weekLook'
import type { WeekLine } from '@/features/week/lib/weekWords'

function Line({ tile, label, text, sub, line }: WeekLine & { tile: React.ReactNode; line: boolean }) {
  return (
    <>
      <div className="flex items-start gap-3 px-4 py-3">
        <span className="shrink-0 flex">{tile}</span>
        <div className="min-w-0 flex-1 tabular-nums">
          <p className="text-12 text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-0.5 text-15 font-semibold leading-snug text-slate-900 dark:text-white text-pretty break-words">
            {text}
          </p>
          <p className="mt-0.5 text-13 leading-snug text-slate-500 dark:text-slate-400 text-pretty">{sub}</p>
        </div>
      </div>
      {line && <Divider inset="glyph" />}
    </>
  )
}

const Mark = ({ color, children }: { color: string; children: React.ReactNode }) => (
  <CategoryTile color={color}>
    <span className="cat-glyph">{children}</span>
  </CategoryTile>
)

export interface WeekLinesProps {
  week: Week & { look: WeekLook }
}

/** What a week's summary says, top to bottom: the figure, what made the difference, and what to try. */
export default function WeekLines({ week: { look, answer, current, soFar, currency } }: WeekLinesProps) {
  const { tried, rows, idea, apart } = look
  const beside = apartWords(apart)
  const lines = [
    tried && {
      key: 'tried',
      ...triedWords(tried),
      tile: tried.kept ? (
        <Mark color={MONEY_IN}>
          <IconCheckCircle size={20} />
        </Mark>
      ) : (
        <Mark color={QUIET}>
          <IconTarget size={20} />
        </Mark>
      ),
    },
    ...rows.map(r => ({
      key: r.name,
      ...rowWords(r),
      tile: <CategoryTile cat={r.category ?? { name: r.name }} />,
    })),
    idea &&
      current &&
      answer !== 'no' && {
        key: 'idea',
        ...ideaWords(idea, answer === 'yes' ? soFar : null),
        tile: (
          <Mark color={ACCENT}>
            <IconTarget size={20} />
          </Mark>
        ),
      },
  ].filter(x => !!x)

  return (
    <div className="pb-1">
      <p className="text-12 text-slate-500 dark:text-slate-400">Everyday spending</p>
      <p className="mt-1 text-28 leading-none font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
        {formatWhole(look.spent, currency)}
      </p>
      <p className="mt-2 text-15 leading-snug text-slate-700 dark:text-slate-200 tabular-nums text-pretty">
        {sizeWords(look)}
      </p>
      {beside && (
        <p className="mt-1 text-13 leading-snug text-slate-500 dark:text-slate-400 tabular-nums text-pretty">
          {beside}
        </p>
      )}
      {lines.length > 0 && (
        <SheetList className="mt-3">
          {lines.map(({ key, ...l }, i) => (
            <Line key={key} {...l} line={i < lines.length - 1} />
          ))}
        </SheetList>
      )}
    </div>
  )
}
