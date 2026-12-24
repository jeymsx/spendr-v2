import { useEffect } from 'react'

import { useAskScreen } from '@/features/ask/hooks/useAskScreen'
import { STARTERS } from '@/features/ask/lib/answerFor'
import { clearTalk } from '@/features/ask/lib/talk'
import { IconChevronLeft } from '@/shared/components/Icons'
import { useBack } from '@/shared/hooks/useBack'
import { useKeyboardInset } from '@/shared/hooks/useKeyboardInset'
import { useMeta } from '@/shared/hooks/useTable'
import Chip from '@/shared/ui/Chip'
import { cx } from '@/shared/ui/cx'
import IconButton from '@/shared/ui/IconButton'

import AskField from './AskField'
import AskLight from './AskLight'
import Conversation from './Conversation'
import AskGlyph from './Glyphs'
import LiveWallet from './LiveWallet'

/**
 * Ask Spendr on the phone: a page of its own, with the tab bar out of the way
 * (index.css .ask-page). The wallet greets you, then sits at the top while
 * you talk.
 */
export default function AskPage() {
  const back = useBack('/')
  const screen = useAskScreen()
  const { said, thinking, mood, look, level, empty, ask, field } = screen
  const name = String(useMeta<string>('userName') ?? '')
    .trim()
    .split(/\s+/)[0]
  const vp = useKeyboardInset()

  // iOS slides the page up for the keyboard. The page sizes itself to what is left instead.
  useEffect(() => {
    if (vp.open) window.scrollTo(0, 0)
  }, [vp.open, vp.top])

  return (
    <div
      data-own-keyboard=""
      className={cx(
        'ask-page relative flex flex-col overflow-hidden text-slate-900 dark:text-white',
        empty && 'is-new',
      )}
      style={vp.open ? { height: vp.height, transform: vp.top ? `translateY(${vp.top}px)` : undefined } : undefined}
    >
      <AskLight mood={mood} level={level} hero={empty && !vp.open} />

      <header className="relative z-10 flex items-center justify-between px-5 pt-safe-header">
        <IconButton label="Back" onClick={back}>
          <IconChevronLeft />
        </IconButton>
        <h1 className="sr-only">Ask Spendr</h1>
        {!empty && (
          <IconButton label="New chat" className="ask-rise" onClick={clearTalk} disabled={thinking}>
            <AskGlyph name="again" size={18} />
          </IconButton>
        )}
      </header>

      <div className={cx('ask-wallet', vp.open && 'is-small')}>
        <div className="ask-float">
          <LiveWallet size={164} mood={mood} look={look} level={level} />
        </div>
        <p className="ask-hello" aria-hidden={!empty}>
          {name ? `Hey ${name}!` : 'Hey!'}
        </p>
      </div>

      {empty ? (
        <div className="ask-greeting px-6 text-center">
          <p className="text-28 leading-tight font-semibold tracking-tight text-balance">What can I help with?</p>
          <div className="mt-6 flex flex-col items-center gap-2">
            {STARTERS.map(q => (
              <Chip key={q} onClick={() => ask(q)} disabled={field.busy}>
                {q}
              </Chip>
            ))}
          </div>
        </div>
      ) : (
        <Conversation said={said} thinking={thinking} onAsk={ask} className="ask-talk flex-1 min-h-0 px-4" />
      )}

      <div className={cx('ask-foot relative px-4', vp.open && 'is-tight')}>
        <AskField {...field} />
      </div>
    </div>
  )
}
