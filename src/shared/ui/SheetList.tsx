import { cx } from './cx'

/**
 * The rows of a sheet.
 *
 * A sheet is already a card: it has the fill, the edge and the corners. A card
 * inside it drew all three again a finger's width in, so four rows had two
 * outlines round them. The rows go straight on the sheet instead, starting
 * where its title does, and a pressed one lights up nearly edge to edge.
 *
 * It takes rows with the 16px side padding a card's rows have.
 */
export interface SheetListProps {
  className?: string
  children?: React.ReactNode
}

export default function SheetList({ className = '', children }: SheetListProps) {
  return <div className={cx('sheet-list -mx-4', className)}>{children}</div>
}
