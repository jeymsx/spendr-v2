/** The account form's delete confirmation: why it cannot go, or the last word before it does. Part of ./AccountFormSheet.tsx. */

import Button from '@/shared/ui/Button'

export interface AccountFormDeleteBodyProps {
  deleteBlocked: 'sub-accounts' | number | null
  accountName?: string
  saving: boolean
  /** Back to the form. */
  onBack: () => void
  onDelete: () => void
}

/* The delete confirmation's content, defined once.

   In the sheet it replaces the sheet's body, which is what a sheet is for.
   On a page it cannot do that: swapping a whole screen for three lines and
   a button left the form gone, the header describing a screen that was no
   longer there, and two thirds of the display empty. It is a modal over
   the page instead - the form stays where it was, which is also the honest
   picture of what is happening, since nothing has been deleted yet. */
export default function AccountFormDeleteBody({ deleteBlocked, accountName, saving, onBack, onDelete }: AccountFormDeleteBodyProps) {
  return (
    <>
      {deleteBlocked ? (
        <>
          <p className="text-sm text-center text-slate-500 dark:text-slate-400 mb-2">
            Cannot delete <span className="font-semibold text-slate-800 dark:text-white">{accountName}</span>
          </p>
          <p className="text-xs text-center text-slate-400 dark:text-slate-500 mb-6 leading-relaxed">
            {deleteBlocked === 'sub-accounts'
              ? 'This account has sub-accounts. Delete or re-assign them first.'
              : `This account has ${deleteBlocked} ${deleteBlocked === 1 ? 'transaction' : 'transactions'}. Remove those transactions first.`}
          </p>
          <Button variant="secondary" block onClick={onBack}>
            Go back
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-center text-slate-500 dark:text-slate-400 mb-1">
            Permanently delete <span className="font-semibold text-slate-800 dark:text-white">{accountName}</span>?
          </p>
          <p className="text-xs text-center text-slate-400 dark:text-slate-500 mb-6">
            This cannot be undone.
          </p>
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={onBack} disabled={saving}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              className="flex-[2]"
              onClick={onDelete} disabled={saving}
            >
              {saving ? 'Deleting…' : 'Delete account'}
            </Button>
          </div>
        </>
      )}
    </>
  )
}
