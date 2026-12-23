import { useState } from 'react'

import { FOLDER_MAX } from '@/features/notes/lib/noteFiling'
import Button from '@/shared/ui/Button'
import Field from '@/shared/ui/Field'
import Sheet from '@/shared/ui/Sheet'

export interface FolderNameSheetProps {
  open: boolean
  onClose: () => void
  title: string
  initial?: string
  confirmLabel: string
  /** Says what is wrong (a string) or, returning nothing, that it worked. */
  onSubmit: (name: string) => Promise<string | null | void>
}

/**
 * A sheet that asks for a folder's name: making one, or renaming it.
 */
export function FolderNameSheet({ open, onClose, title, initial = '', confirmLabel, onSubmit }: FolderNameSheetProps) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Each opening starts from what it was given, and clean.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName(initial)
      setError(null)
      setBusy(false)
    }
  }

  async function submit() {
    if (busy) return
    if (!name.trim()) {
      setError('Give it a name')
      return
    }
    setBusy(true)
    try {
      const problem = await onSubmit(name)
      if (problem) {
        setError(problem)
        setBusy(false)
      }
    } catch (e) {
      console.error('[Notes] folder failed:', e)
      setError('Could not save the folder. Try again.')
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <Button block disabled={busy || !name.trim()} onClick={submit}>
          {confirmLabel}
        </Button>
      }
    >
      <Field
        label="Name"
        value={name}
        maxLength={FOLDER_MAX}
        placeholder="Work, Ideas, Shopping"
        error={error}
        autoFocus
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          setName(e.target.value)
          setError(null)
        }}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            submit()
          }
        }}
      />
    </Sheet>
  )
}
