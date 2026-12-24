import { useEffect, useRef } from 'react'

import AskField from '@/features/ask/components/AskField'
import AskLight from '@/features/ask/components/AskLight'
import Conversation from '@/features/ask/components/Conversation'
import AskGlyph from '@/features/ask/components/Glyphs'
import LiveWallet from '@/features/ask/components/LiveWallet'
import { useAskScreen } from '@/features/ask/hooks/useAskScreen'
import { STARTERS } from '@/features/ask/lib/answerFor'
import { setAskOpen } from '@/features/ask/lib/askPane'
import { clearTalk } from '@/features/ask/lib/talk'
import { useMeta } from '@/shared/hooks/useTable'
import Chip from '@/shared/ui/Chip'
import { IX } from '@/shared/ui/desktop/Icons'
import IconButton from '@/shared/ui/IconButton'

/**
 * Ask Spendr on a computer: a pane down the right, with the page still in use
 * beside it. The page narrows to make room, and below 1280px the pane lies
 * over it (web.css .ask-pane).
 */
export default function AskPane() {
  const { said, thinking, mood, look, level, empty, ask, field } = useAskScreen()
  const name = String(useMeta<string>('userName') ?? '')
    .trim()
    .split(/\s+/)[0]
  const input = useRef<HTMLTextAreaElement>(null)

  // Opened to be typed in. Not after a reload, which nobody asked anything of.
  useEffect(() => {
    if (document.activeElement && document.activeElement !== document.body) input.current?.focus()
  }, [])

  return (
    <aside className="ask-pane" aria-label="Ask Spendr">
      <AskLight mood={mood} level={level} hero={false} />
      <header className="relative z-10 flex h-16 shrink-0 items-center gap-2.5 px-4">
        <LiveWallet size={34} mood={mood} look={look} level={level} />
        <h2 className="flex-1 text-15 font-semibold">Ask Spendr</h2>
        {!empty && (
          <IconButton label="New chat" onClick={clearTalk} disabled={thinking}>
            <AskGlyph name="again" size={18} />
          </IconButton>
        )}
        <IconButton label="Close" onClick={() => setAskOpen(false)}>
          <IX size={18} />
        </IconButton>
      </header>
      {empty ? (
        <div className="relative flex min-h-0 flex-1 flex-col justify-end px-4 pb-4">
          <p className="text-22 leading-tight font-semibold tracking-tight">
            {name ? `Hey ${name}!` : 'Hey!'}
            <br />
            What can I help with?
          </p>
          <div className="mt-4 flex flex-col items-start gap-2">
            {STARTERS.map(q => (
              <Chip key={q} onClick={() => ask(q)} disabled={field.busy}>
                {q}
              </Chip>
            ))}
          </div>
        </div>
      ) : (
        <Conversation said={said} thinking={thinking} onAsk={ask} className="ask-talk relative flex-1 min-h-0 px-4" />
      )}
      <div className="relative p-4">
        <AskField ref={input} {...field} />
      </div>
    </aside>
  )
}
