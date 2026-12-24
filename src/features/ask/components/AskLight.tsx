import VoiceLight from '@/features/logging/components/voice/VoiceLight'
import { cx } from '@/shared/ui/cx'

import type { Mood } from './LiveWallet'

export interface AskLightProps {
  mood: Mood
  /** Nothing said yet: the light is higher. */
  hero: boolean
  /** How loud the voice is now, 0 to 1. */
  level: () => number
}

/**
 * Blue light at the foot of Ask Spendr: low while you read, side to side
 * while it thinks, and up with your voice, where it is the same light quick
 * log listens with. The wallet's blue, whatever the accent is.
 *
 * At rest nothing moves, so the blur is drawn once (index.css .ask-light).
 */
export default function AskLight({ mood, hero, level }: AskLightProps) {
  const listening = mood === 'listen'
  return (
    <>
      <div
        aria-hidden="true"
        className={cx('ask-light', hero && 'is-hero', mood === 'think' && 'is-thinking', listening && 'is-listening')}
      >
        <span />
        <span />
        <span />
        <span />
      </div>
      <VoiceLight on={listening} level={level} />
    </>
  )
}
