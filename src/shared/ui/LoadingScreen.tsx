import { cx } from './cx'
import Spinner from './Spinner'

/**
 * The whole screen, waiting: a 32px ring in the middle of the page ground.
 *
 * Five of these were copied out by hand (Shell, App, WebApp, Login,
 * WebLogin) and one more was a single class away from each of them. They
 * are the same picture, so they are one component; the differences that
 * were real are props.
 *
 * ── booting ──
 *
 * The boot screens carry `data-booting`. lib/splash.ts keeps the native
 * splash up until no element with it is left, so the hand-off from splash to
 * app happens once, onto a real screen, instead of onto this spinner and
 * then again onto the screen. Only the screens the app boots through set it:
 * Login's own wait comes after the splash has gone.
 */
export interface LoadingScreenProps {
  /** Mark it as a boot screen for the splash hand-off (see above). */
  booting?: boolean
  /** `page` is the phone's ground; `desktop` the computer's `--d-bg`. */
  surface?: 'page' | 'desktop'
  /**
   * `screen` (100vh) or `dvh`, which follows the phone's toolbars. Login used
   * dvh and the rest screen; kept as they were.
   */
  height?: 'screen' | 'dvh'
}

export default function LoadingScreen({ booting = false, surface = 'page', height = 'screen' }: LoadingScreenProps) {
  return (
    <div
      data-booting={booting ? 'true' : undefined}
      className={cx(
        height === 'dvh' ? 'min-h-dvh' : 'min-h-screen',
        'flex items-center justify-center',
        surface === 'desktop' ? 'bg-[var(--d-bg)]' : 'bg-page',
      )}
    >
      <Spinner size={32} />
    </div>
  )
}

/**
 * Part of a screen, waiting: a lazy page or a form loading inside a drawer.
 *
 * A 28px ring, one step down from the full screen's, centred in a box the
 * caller sizes. The box is sized to roughly what will arrive (60dvh for a
 * page, a band of padding in a drawer) so the frame around it does not jump.
 */
export interface LoadingPaneProps {
  /** Layout only: the box's height or padding (`py-20`, `min-h-[60dvh]`). */
  className?: string
}

export function LoadingPane({ className }: LoadingPaneProps) {
  return (
    <div className={cx('flex items-center justify-center', className)}>
      <Spinner size={28} />
    </div>
  )
}
