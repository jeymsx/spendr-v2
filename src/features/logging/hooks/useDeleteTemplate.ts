import { useCallback } from 'react'

import { deleteTemplate, restoreTemplate } from '@/db/templates'
import { useToast } from '@/shared/providers/ToastContext'

import type { Template } from '@/types'

/** Deletes a template at once, with Undo, wherever it was deleted from. */
export function useDeleteTemplate() {
  const { showToast } = useToast()
  return useCallback(
    async (tpl: Template) => {
      try {
        await deleteTemplate(tpl)
        showToast('Template deleted', 'success', {
          actionLabel: 'Undo',
          onAction: () => {
            restoreTemplate(tpl).catch(e => {
              console.error('[templates] restore failed:', e)
              showToast('Could not put it back. Try again.', 'error')
            })
          },
        })
        return true
      } catch (e) {
        console.error('[templates] delete failed:', e)
        showToast('Could not delete the template. Try again.', 'error')
        return false
      }
    },
    [showToast],
  )
}
