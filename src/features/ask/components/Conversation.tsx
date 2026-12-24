import { useEffect, useRef } from 'react'

import { useLedger } from '@/features/ask/hooks/useLedger'
import { bold } from '@/features/ask/lib/words'
import { untilWords } from '@/features/payday/lib/leftWords'
import Chip from '@/shared/ui/Chip'
import { prefersReducedMotion } from '@/shared/ui/motion'

import AnswerCard from './AnswerCard'
import AskWords from './AskWords'

import type { Message, Spendrs } from '@/features/ask/lib/talk'

/** What a list being logged says: a question first, and what is left once it is done. */
function useLogWords(message: Spendrs): string | null {
  const left = useLedger()?.left
  if (message.answer.card?.kind !== 'log') return null
  if (!message.done.card) return 'Is this right?'
  // Nor when the account they live on is not in it: nothing left would be wrong.
  if (!left?.hasSpending || (left.left <= 0.5 && left.uncounted.length > 0)) return 'Logged.'
  return left.left > 0.5
    ? `Logged. You have ${bold(left.left)} left ${untilWords(left.period)}.`
    : `Logged. Nothing extra is left ${untilWords(left.period)}.`
}

function Reply({ message, last, onAsk }: { message: Spendrs; last: boolean; onAsk: (q: string) => void }) {
  const { answer, done } = message
  const log = useLogWords(message)
  const words = log ?? done.card?.said ?? answer.say
  return (
    <div className="ask-rise flex flex-col gap-3">
      <p className="px-1 text-15 leading-snug text-pretty">
        <AskWords text={words} />
      </p>
      <AnswerCard message={message} last={last} onAsk={onAsk} />
      {answer.after && (
        <p className="px-1 text-15 leading-snug text-pretty">
          <AskWords text={answer.after} />
        </p>
      )}
      {last && !!answer.next?.length && (
        <div className="flex flex-wrap gap-2">
          {answer.next.map(q => (
            <Chip key={q} onClick={() => onAsk(q)}>
              {q}
            </Chip>
          ))}
        </div>
      )}
    </div>
  )
}

export interface ConversationProps {
  said: Message[]
  thinking: boolean
  onAsk: (question: string) => void
  className?: string
}

/** What has been said, newest at the bottom and kept in view. */
export default function Conversation({ said, thinking, onAsk, className = '' }: ConversationProps) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useRef(0)
  useEffect(() => {
    const el = box.current
    if (!el) return
    // Come back to where it was left; after that, down to what was just said.
    el.scrollTo({ top: el.scrollHeight, behavior: seen.current && !prefersReducedMotion() ? 'smooth' : 'auto' })
    seen.current = said.length
  }, [said.length, thinking])

  // The box below grows with what is in it. Somebody at the end stays at the end.
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let was = el.clientHeight
    const watch = new ResizeObserver(() => {
      if (el.scrollTop + was >= el.scrollHeight - 8) el.scrollTop = el.scrollHeight
      was = el.clientHeight
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  return (
    <div
      ref={box}
      role="log"
      aria-label="Conversation"
      className={`overflow-y-auto overscroll-contain no-scrollbar ${className}`}
    >
      <div className="flex min-h-full flex-col gap-4">
        {said.map((m, i) =>
          m.who === 'me' ? (
            <p
              key={m.id}
              className="ask-rise self-end max-w-[84%] rounded-3xl px-4 py-2.5 text-15 leading-snug wrap-anywhere bg-slate-100 dark:bg-white/[0.10]"
            >
              {m.text}
            </p>
          ) : (
            <Reply key={m.id} message={m} last={i === said.length - 1} onAsk={onAsk} />
          ),
        )}
        {thinking && (
          <p role="status" className="ask-wait px-1 text-15 leading-snug text-slate-500 dark:text-slate-400">
            Looking at your numbers
          </p>
        )}
      </div>
    </div>
  )
}
