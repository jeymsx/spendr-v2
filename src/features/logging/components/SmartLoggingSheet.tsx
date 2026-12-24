import { SMART_DOES, SMART_SENDS } from '@/features/logging/lib/smart/smartLogging'
import Button from '@/shared/ui/Button'
import Sheet from '@/shared/ui/Sheet'

export interface SmartLoggingSheetProps {
  open: boolean
  /** Not now, and every other way of closing it. */
  onClose: () => void
  onTurnOn: () => void
  /** Signed out: its button goes to sign in, since the server answers nobody else. */
  signedIn: boolean
  onSignIn: () => void
  /** Something else that sends more, asked for the same way: advice (features/ask/lib/advice). */
  about?: { title: string; does: string; sends: string }
  z?: number
}

const READING = { title: 'Turn on smart reading?', does: SMART_DOES, sends: SMART_SENDS }

/**
 * Asked the first time something needs smart reading: what it does, exactly
 * what leaves the phone, and Turn on or Not now. The same words as beside its
 * switch in Preferences (lib/smart/smartLogging.ts). Whoever opens it carries
 * on with what the person was doing, either way.
 */
export default function SmartLoggingSheet({
  open,
  onClose,
  onTurnOn,
  signedIn,
  onSignIn,
  about = READING,
  z = 120,
}: SmartLoggingSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={about.title}
      z={z}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Not now
          </Button>
          <Button className="flex-1" onClick={signedIn ? onTurnOn : onSignIn}>
            {signedIn ? 'Turn on' : 'Sign in'}
          </Button>
        </div>
      }
    >
      <div className="space-y-3 pb-2 text-15 leading-relaxed text-slate-600 dark:text-slate-300">
        <p>{about.does}</p>
        <p>{about.sends}</p>
        <p>{signedIn ? 'You can turn it off any time in Preferences.' : 'It needs you to be signed in.'}</p>
      </div>
    </Sheet>
  )
}
