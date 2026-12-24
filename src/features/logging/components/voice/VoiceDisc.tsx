import { Microphone01, XClose } from '@untitledui/icons'

import { cx } from '@/shared/ui/cx'

export interface VoiceDiscProps {
  /** The middle of the + that is held; null puts it at the bottom of the screen. */
  at: { x: number; y: number } | null
  shown: boolean
  /** It is listening, so it is at its full size. */
  on: boolean
  /** The finger has slid off: letting go throws the recording away. */
  away: boolean
  /** Tapped to finish; null while a finger is holding the +. */
  onDone: (() => void) | null
}

/** The microphone, over the + while it is held. Tapped to finish when nothing is. */
export default function VoiceDisc({ at, shown, on, away, onDone }: VoiceDiscProps) {
  const live = shown && !!onDone
  return (
    <button
      type="button"
      aria-label="Done talking"
      aria-hidden={!live}
      tabIndex={live ? 0 : -1}
      onClick={onDone ?? undefined}
      /* --loud: how loud it is (VoiceLight). It breathes with the voice. */
      style={{ ...(at ? { left: at.x, top: at.y } : {}), scale: 'calc(1 + var(--loud, 0) * 0.1)' }}
      className={cx(
        'absolute w-[72px] h-[72px] -ml-9 rounded-full flex items-center justify-center',
        'transition-[opacity,transform,background-color] duration-base ease-out',
        at ? '-mt-9' : 'left-1/2 bottom-[calc(40px+env(safe-area-inset-bottom,0px))]',
        away ? 'bg-slate-600 dark:bg-slate-700' : 'bg-primary text-on-primary',
        shown ? 'opacity-100' : 'opacity-0',
        live ? 'pointer-events-auto' : 'pointer-events-none',
        on ? 'transform-none' : '[transform:scale(0.8)]',
      )}
    >
      <span className={cx('w-11 h-11 rounded-full bg-white/25 flex items-center justify-center', away && 'text-white')}>
        {away ? <XClose size={20} strokeWidth={2} /> : <Microphone01 size={20} strokeWidth={2} />}
      </span>
    </button>
  )
}
