import { StepProgress } from '@/features/accounts/components/NewFields'
import IconButton from '@/shared/ui/IconButton'
import PinnedTop from '@/shared/ui/PinnedTop'

export interface NewAccountHeaderProps {
  step: number
  steps: string[]
  current: string
  back: () => void
}

// ── Icons ──────────────────────────────────────────────────────────────────────

function IconChevronLeft() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 18l-6-6 6-6" />
    </svg>
  )
}

/** The new-account flow's pinned top: Back, the title, and how far along. Part of ../AccountNew.tsx. */
export function NewAccountHeader({ step, steps, current, back }: NewAccountHeaderProps) {
  return (
    <>
      {/* ── Header ── */}
      {/* ── Step chrome, pinned ──────────────────────────────────────────

          Steps one and two scroll - the institution grid is forty tiles - and
          the header scrolled away with them, taking the back button and the
          step count with it. Halfway down the bank list there was nothing on
          screen saying where you were or how to get out.

          The pinned top every page has (ui/PinnedTop.tsx): clear at rest,
          frosted once the bank grid or the card slides under it. It had a
          frost of its own, always on and fading out partway down the bar,
          which left bank logos showing sharp behind the title.

          The progress bar comes along because it is the same chrome: it
          answers "how much is left", which is only useful while you are still
          in it. ── */}
      <PinnedTop className="shrink-0 pb-2">
        <header className="relative flex items-center gap-2 px-5 pt-safe-header pb-3 shrink-0">
          <IconButton label={step === 0 ? 'Back to accounts' : 'Previous step'} onClick={back}>
            <IconChevronLeft />
          </IconButton>
          <h1 className="flex-1 text-center text-base font-semibold text-slate-800 dark:text-white truncate px-1">
            New account
          </h1>
          <span className="w-9 shrink-0 text-right text-11 font-semibold tabular-nums text-slate-500 dark:text-slate-400">
            {steps.indexOf(current) + 1}/{steps.length}
          </span>
        </header>

        {/* ── The final step: the card is the whole screen ──

            Progress moves to the top so nothing sits between the card and the
            middle of the viewport, and the block centres in what is left. On
            every other step the card stays a running preview pinned under the
            header. ── */}
        <StepProgress steps={steps} index={steps.indexOf(current)} className="relative shrink-0" />
      </PinnedTop>
    </>
  )
}
