import { Microphone01 } from '@untitledui/icons'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'

import SmartLoggingSheet from '@/features/logging/components/SmartLoggingSheet'
import FadeText from '@/features/logging/components/voice/FadeText'
import { COUNT_FROM, FULL } from '@/features/logging/lib/voice/talk'
import { leaveThen } from '@/shared/lib/backGuard'
import Button from '@/shared/ui/Button'
import { cx } from '@/shared/ui/cx'
import IconButton from '@/shared/ui/IconButton'

import AskGlyph from './Glyphs'

import type { SmartLogging } from '@/features/logging/hooks/useSmartLogging'
import type { Voice } from '@/features/logging/hooks/useVoice'
import type { Talk } from '@/features/logging/lib/voice/talk'

export interface AskFieldProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  voice: Voice
  smart: SmartLogging
  /** An answer is on its way, or the ledger is still loading. */
  busy?: boolean
  onFocus?: () => void
  onBlur?: () => void
}

/** The most one question can be; the server takes the same (supabase/functions/spendr-ai). */
export const LONGEST = 1200
/** How near the end it starts to say so. */
const NEARLY = 60

/** The microphone, beside words or instead of them. */
const QUIET_ROUND = 'bg-slate-900/[0.06] text-slate-700 dark:bg-white/[0.12] dark:text-white'

/** What the field says while it is a microphone. */
function hearing(talk: Talk, left: number): string {
  if (talk.at === 'starting') return talk.prompt ? 'Allow the microphone' : 'One second'
  if (talk.at === 'listening')
    return left <= COUNT_FROM ? `${left} second${left === 1 ? '' : 's'} left` : 'I’m listening'
  return 'Writing it down'
}

/**
 * Where you ask: a box with one round button at its end. Empty, the button is
 * a microphone; with words in it, it sends them; while it listens, it says you
 * are done. What was said lands in the box, to be read and put right before it
 * goes, so the box grows to show all of it.
 */
const AskField = forwardRef<HTMLTextAreaElement, AskFieldProps>(function AskField(
  { value, onChange, onSend, voice, smart, busy = false, onFocus, onBlur },
  ref,
) {
  const navigate = useNavigate()
  const { talk } = voice
  const typing = talk.at === 'typing' || talk.at === 'asking'
  const listening = talk.at === 'listening'
  const written = !!value.trim()
  const mic = typing && !written && voice.possible
  const room = LONGEST - value.trim().length
  const ready = listening || (typing && !busy && (mic || (written && room >= 0)))

  /* What is said above the box is about the last time it listened, until the
     words are changed. The microphone stays for the rest until they are sent. */
  const [changed, setChanged] = useState<Talk | null>(null)
  const [sent, setSent] = useState<Talk | null>(null)
  const full = talk.at === 'typing' && !!talk.full && written && talk !== sent
  const trouble = talk.at === 'typing' && talk !== changed ? talk.trouble : null
  const count =
    !typing || room > NEARLY
      ? null
      : room < 0
        ? `${-room} ${room === -1 ? 'character' : 'characters'} too many. Shorten it to send.`
        : `${room} ${room === 1 ? 'character' : 'characters'} left`
  const note = trouble ?? count ?? (full && talk !== changed ? `${FULL}. Tap the mic to say the rest.` : null)
  const say = () => {
    // The keyboard would sit over the light.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    voice.tap()
  }

  const box = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(ref, () => box.current!)

  /* What was said has just landed. With a keyboard to hand, the cursor goes
     after it. On a phone the keyboard would only cover the answer above. */
  const was = useRef(talk.at)
  useEffect(() => {
    const landed = was.current === 'reading' && talk.at === 'typing' && written
    was.current = talk.at
    const el = box.current
    if (!landed || !el) return
    el.scrollTop = el.scrollHeight
    if (!window.matchMedia('(pointer: fine)').matches) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [talk.at, written])

  return (
    <>
      {note && (
        <p
          role={trouble ? 'alert' : 'status'}
          className="ask-rise pb-3 text-center text-13 leading-relaxed text-pretty text-slate-600 dark:text-slate-300"
        >
          {note}
        </p>
      )}
      <form
        className="ask-field relative flex min-h-14 items-end gap-2 border py-[7px] pl-5 pr-2"
        onSubmit={e => {
          e.preventDefault()
          if (!typing || !written || busy || room < 0) return
          setSent(talk)
          setChanged(talk)
          onSend()
        }}
      >
        {/* The words again, unseen, give the box its height. 16px, or iOS zooms the page in on it. */}
        <span className="grid min-w-0 flex-1 text-base leading-6">
          <span
            aria-hidden="true"
            className="invisible col-start-1 row-start-1 max-h-[208px] overflow-hidden whitespace-pre-wrap break-words py-2"
          >
            {typing ? `${value} ` : ' '}
          </span>
          <textarea
            ref={box}
            rows={1}
            value={value}
            onChange={e => {
              setChanged(talk)
              onChange(e.target.value.replace(/\s*\n\s*/g, ' '))
            }}
            onKeyDown={e => {
              // Enter sends, unless it is picking a word from a keyboard's list.
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }}
            onFocus={onFocus}
            onBlur={onBlur}
            placeholder="Ask or say anything"
            aria-label="Ask Spendr"
            enterKeyHint="send"
            autoComplete="off"
            readOnly={!typing}
            tabIndex={typing ? undefined : -1}
            className={cx(
              'col-start-1 row-start-1 h-full w-full min-w-0 resize-none overflow-y-auto no-scrollbar break-words bg-transparent py-2 outline-none text-slate-900 placeholder:text-slate-500 dark:text-white dark:placeholder:text-slate-300',
              !typing && 'opacity-0 pointer-events-none',
            )}
          />
        </span>
        {!typing && (
          <span className="absolute inset-y-0 left-5 right-14 flex items-center justify-between gap-2 text-base">
            <span role="status">
              <FadeText text={hearing(talk, voice.left)} />
            </span>
            <Button
              size="xs"
              variant="quiet"
              className="px-3 animate-[fadeIn_var(--dur-base)_var(--ease-out)_both]"
              onClick={voice.cancel}
            >
              Cancel
            </Button>
          </span>
        )}
        {full && voice.possible && (
          <IconButton
            label="Say the rest"
            variant="plain"
            size="lg"
            onClick={say}
            disabled={busy}
            className={QUIET_ROUND}
          >
            <Microphone01 size={18} strokeWidth={1.8} />
          </IconButton>
        )}
        {/* design-ok: the field's own round button, one of its three faces. */}
        <button
          type={mic || listening ? 'button' : 'submit'}
          aria-label={listening ? 'Done talking' : mic ? 'Say it instead' : 'Send'}
          disabled={!ready}
          onClick={listening ? voice.done : mic ? say : undefined}
          className={cx(
            'press press-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-quick',
            mic ? QUIET_ROUND : ready ? 'bg-primary text-on-primary' : 'text-slate-400 dark:text-slate-500',
          )}
        >
          {mic ? (
            <Microphone01 size={18} strokeWidth={1.8} />
          ) : (
            <AskGlyph name={listening ? 'check' : 'send'} size={18} />
          )}
        </button>
      </form>
      {createPortal(
        <SmartLoggingSheet
          open={talk.at === 'asking'}
          onClose={() => {
            if (smart.signedIn && !smart.on) void smart.set(false)
            voice.cancel()
          }}
          onTurnOn={() => {
            void smart.set(true)
            voice.carryOn()
          }}
          signedIn={smart.signedIn}
          onSignIn={() => leaveThen(() => navigate('/settings/sync'))}
        />,
        document.body,
      )}
    </>
  )
})

export default AskField
