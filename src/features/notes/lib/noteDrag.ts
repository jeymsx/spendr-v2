/** The type a dragged note row carries. */
export const NOTE_DRAG = 'text/spendr-note'

/** A dragged note is over a folder that will take it. */
export const carriesNote = (e: React.DragEvent) => [...(e.dataTransfer?.types ?? [])].includes(NOTE_DRAG)
