/** The account form's buttons that live in Sheet's chrome: Delete by the title, Cancel and Save in the footer. Part of ./AccountFormSheet.tsx. */

import Button from '@/shared/ui/Button'

/* Only in the sheet. On a page Delete is the last thing on the form
   instead - a destructive action does not belong at the top of a
   screen, a thumb's width from Back. */
export function SheetDeleteAction({ onClick }: { onClick: () => void }) {
  return (
    <Button size="xs" variant="dangerTint" className="px-4" onClick={onClick}>
      Delete
    </Button>
  )
}

export interface SheetFooterProps {
  isEdit: boolean
  saving: boolean
  onCancel: () => void
  onSave: () => void
}

/* Pinned under the body rather than trailing it. The panel is capped at
   92dvh and scrolls, so on a short screen Save sat below the fold. */
export function SheetFooter({ isEdit, saving, onCancel, onSave }: SheetFooterProps) {
  return (
    <div className="flex gap-3">
      <Button variant="secondary" className="flex-1" onClick={onCancel} disabled={saving}>
        Cancel
      </Button>
      <Button className="flex-[2]" onClick={onSave} disabled={saving}>
        {saving ? 'Saving…' : isEdit ? 'Save' : 'Add account'}
      </Button>
    </div>
  )
}
