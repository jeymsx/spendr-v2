import { useEffect, useMemo, useState } from 'react'

import { readWithHelp } from '@/features/logging/lib/smart/readWithHelp'
import { localDateStr } from '@/features/logging/lib/terms'
import { isSettled } from '@/features/logging/lib/toLog/entry'
import { mergeLine } from '@/features/logging/lib/toLog/merge'
import { useTable } from '@/shared/hooks/useTable'

import type { SmartCode } from '@/features/logging/lib/smart/askSmart'
import type { SentEntry } from '@/features/logging/lib/smart/types'
import type { ToLog } from '@/features/logging/lib/toLog/entry'

const NOBODY: ReadonlySet<number> = new Set()

export interface SmartRead {
  /** What was read, with smart logging's part put in as it arrives. */
  entries: ToLog[]
  /** The lines the phone could not settle by itself. */
  unclear: number
  /** The ones being asked about now. */
  reading: ReadonlySet<number>
  /** Why it could not help, if it could not. */
  trouble: SmartCode | null
}

/**
 * Has smart logging read the lines the phone could not settle, and only those.
 *
 * @param lines  each line's words by its number, as they are sent
 * @param ask  it is turned on, and the list is in front of somebody
 */
export function useSmartRead(read: ToLog[], lines: ReadonlyMap<number, string>, ask: boolean): SmartRead {
  const accounts = useTable('accounts', [])
  const categories = useTable('categories', [])
  const [answers, setAnswers] = useState<ReadonlyMap<string, SentEntry[]>>(new Map())
  const [reading, setReading] = useState<ReadonlySet<number>>(NOBODY)
  const [trouble, setTrouble] = useState<SmartCode | null>(null)

  const unclear = useMemo(() => {
    const at = new Set(read.filter(e => !isSettled(e) && !e.skip).map(e => e.line))
    return [...at].flatMap(line => {
      const text = lines.get(line)
      return text ? [{ line, text }] : []
    })
  }, [read, lines])
  // What there is to ask, as one value: a table or a note saved again asks nothing new.
  const wanted = JSON.stringify(unclear)

  useEffect(() => {
    if (!ask || wanted === '[]') return
    const stop = new AbortController()
    const asked = JSON.parse(wanted) as typeof unclear
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReading(new Set(asked.map(l => l.line)))
    setTrouble(null)
    const names = (type: string) =>
      (categories ?? []).filter(c => (c.type ?? 'expense') === type && c.name !== 'Transfer Fee').map(c => c.name)
    readWithHelp(
      {
        lines: asked,
        categories: { expense: names('expense'), income: names('inflow') },
        accounts: (accounts ?? []).map(a => a.name),
        today: localDateStr(new Date()),
      },
      stop.signal,
    ).then(({ byText, code }) => {
      if (stop.signal.aborted) return
      setAnswers(was => new Map([...was, ...byText]))
      setTrouble(code)
      setReading(NOBODY)
    })
    return () => {
      stop.abort()
      setReading(NOBODY)
    }
    // The names are read when it asks. A new category does not ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask, wanted])

  const entries = useMemo(() => {
    if (!answers.size) return read
    const out: ToLog[] = []
    for (let i = 0; i < read.length;) {
      const line = read[i].line
      const mine: ToLog[] = []
      while (i < read.length && read[i].line === line) mine.push(read[i++])
      out.push(...mergeLine(mine, answers.get(lines.get(line) ?? '') ?? []))
    }
    return out
  }, [read, lines, answers])

  return { entries, unclear: unclear.length, reading, trouble }
}
