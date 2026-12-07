import { IconChevronLeft, IconTemplate } from '@/shared/components/Icons'
import IconButton from '@/shared/ui/IconButton'
import PinnedTop from '@/shared/ui/PinnedTop'

export interface AddExpenseHeaderProps {
  isEdit: boolean
  onBack: () => void
  onTemplates: () => void
}

/** The expense form's header: Back, the title, and Templates. Part of ./AddExpense.tsx. */
export default function AddExpenseHeader({ isEdit, onBack, onTemplates }: AddExpenseHeaderProps) {
  return (
    <>
      {/* ── Header ── */}
      {/* Three columns, the outer two the same width, so the title sits in
          the true centre whatever is either side of it - a 36px back button
          on one, the wider Templates pill (or nothing) on the other - the way
          every SubPage title does. */}
      {/* Pinned while the form scrolls under it, the way every page's
          header is (ui/PinnedTop.tsx). */}
      <PinnedTop className="shrink-0">
        <header className="relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-5 pt-safe-header pb-2 shrink-0">
          <IconButton label="Back" className="justify-self-start" onClick={onBack}>
            <IconChevronLeft />
          </IconButton>
          <h1 className="text-base font-semibold text-slate-800 dark:text-white text-center truncate">
            {isEdit ? 'Edit expense' : 'Add expense'}
          </h1>
          {/* Templates start a new entry from a saved one, which is the opposite
              of editing a particular row. */}
          {!isEdit && (
            /* An icon, as the Back beside it is. "Templates" in words sat hard
               against the centred title on a narrow phone. */
            <IconButton label="Templates" className="justify-self-end" onClick={onTemplates}>
              <IconTemplate size={17} />
            </IconButton>
          )}
        </header>
      </PinnedTop>
    </>
  )
}
