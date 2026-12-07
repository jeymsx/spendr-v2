import { useState } from 'react'

import { NOTE_DRAG, carriesNote } from '@/features/notes/lib/noteDrag'

/**
 * What a folder - a chip, a row - needs to take a dragged note: it lights
 * while one is over it, and filing happens on the drop.
 */
export function useDropTargets(onDropNote: (noteId: number, folder: string | null) => void) {
  const [over, setOver] = useState<string | null>(null)
  /** key: 'all' or a folder's syncId. folder: where a drop files the note. */
  return (key: string, folder: string | null) => ({
    onDragOver: (e: React.DragEvent) => {
      if (carriesNote(e)) {
        e.preventDefault()
        setOver(key)
      }
    },
    onDragLeave: () => setOver(o => (o === key ? null : o)),
    onDrop: (e: React.DragEvent) => {
      if (!carriesNote(e)) return
      e.preventDefault()
      setOver(null)
      const id = Number(e.dataTransfer.getData(NOTE_DRAG))
      if (Number.isFinite(id)) onDropNote(id, folder)
    },
    'data-drop': over === key ? 'true' : undefined,
  })
}
