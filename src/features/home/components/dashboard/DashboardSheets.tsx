import { lazy, Suspense } from 'react'

import TemplateConfirmSheet from '@/features/logging/components/TemplateConfirmSheet'

import type { Template } from '@/types'

const StandingNote = lazy(() => import('@/features/home/components/standing/StandingNote'))

export interface DashboardSheetsProps {
  quickConfirmOpen: boolean
  onCloseQuickConfirm: () => void
  quickTemplate: Template | null
  noteOpen: boolean
  onCloseNote: () => void
}

/** What Home opens over itself: a template's confirm sheet, and the standing note. */
export default function DashboardSheets({
  quickConfirmOpen, onCloseQuickConfirm, quickTemplate, noteOpen, onCloseNote,
}: DashboardSheetsProps) {
  return (
    <>
      {/*
        The sheet the template chips open.

        It was imported at the top of Dashboard and never rendered: the chip
        set quickTemplate and quickConfirmOpen, nothing read either, and
        tapping a template did nothing at all. ESLint had been saying so the
        whole time - 'TemplateConfirmSheet' is defined but never used, and
        'quickTemplate' is assigned a value but never used - in a warning
        stream long enough that nobody reads it.

        Left mounted rather than conditionally rendered so the sheet keeps
        its own exit animation; it returns null when closed.
      */}
      <TemplateConfirmSheet
        open={quickConfirmOpen}
        onClose={onCloseQuickConfirm}
        template={quickTemplate}
      />
      {noteOpen && (
        <Suspense fallback={null}>
          <StandingNote onClose={onCloseNote} />
        </Suspense>
      )}
    </>
  )
}
