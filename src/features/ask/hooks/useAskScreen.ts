import { useEffect, useRef, useState } from 'react'

import { useTalk } from '@/features/ask/lib/talk'
import { useSmartLogging } from '@/features/logging/hooks/useSmartLogging'
import { useVoice } from '@/features/logging/hooks/useVoice'

import { useAsk } from './useAsk'

import type { Mood } from '@/features/ask/components/LiveWallet'
import type { Message } from '@/features/ask/lib/talk'

/** How long the wallet smiles for. */
const GLAD_MS = 950

const doneIn = (said: readonly Message[]) =>
  said.reduce((n, m) => n + (m.who === 'spendr' ? Object.keys(m.done).length : 0), 0)

/** What the phone's page and the computer's pane share: the field, the conversation, and how the wallet feels about it. */
export function useAskScreen() {
  const { said, thinking } = useTalk()
  const { ask, ready } = useAsk()
  const [typed, setTyped] = useState('')
  const [focused, setFocused] = useState(false)
  const [glad, setGlad] = useState(false)

  const smart = useSmartLogging()
  const voice = useVoice({
    hold: null,
    smart,
    onType: () => {},
    // What was heard goes in the field, to be read and put right before it is sent, after whatever is there already.
    onHeard: words => {
      setTyped(was => [was.trim(), words].filter(Boolean).join(' '))
      return false
    },
  })

  // Good news, or something just done: a smile, once.
  const last = said[said.length - 1]
  const news = last?.who === 'spendr' && last.answer.glad ? last.id : 0
  const deeds = doneIn(said)
  const was = useRef({ news, deeds })
  useEffect(() => {
    const smile = (news && news !== was.current.news) || deeds > was.current.deeds
    was.current = { news, deeds }
    if (!smile) return

    setGlad(true)
    const t = setTimeout(() => setGlad(false), GLAD_MS)
    return () => clearTimeout(t)
  }, [news, deeds])

  const { at } = voice.talk
  const mood: Mood =
    thinking || at === 'reading'
      ? 'think'
      : at === 'listening' || at === 'starting'
        ? 'listen'
        : glad
          ? 'glad'
          : focused && typed
            ? 'read'
            : 'rest'

  return {
    said,
    thinking,
    mood,
    /** Where the wallet looks: along the field, as far as has been typed. */
    look: Math.min(1, typed.length / 28),
    empty: said.length === 0 && !thinking,
    level: voice.level,
    ask: (question: string) => {
      setTyped('')
      void ask(question)
    },
    field: {
      voice,
      smart,
      value: typed,
      onChange: setTyped,
      busy: thinking || !ready,
      onFocus: () => setFocused(true),
      onBlur: () => setFocused(false),
      onSend: () => {
        setTyped('')
        void ask(typed)
      },
    },
  }
}
