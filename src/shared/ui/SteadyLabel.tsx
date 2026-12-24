/**
 * Words that change on a button that does not.
 *
 * "Delete" becoming "Deleting…" made the button wider, and whatever stood
 * beside it moved out from under the finger. Here every word the button may
 * say is laid in the same place, all but one unseen, so it is as wide as the
 * longest from the start.
 *
 *   <SteadyLabel of={['Delete', 'Deleting…']} now={busy ? 'Deleting…' : 'Delete'} />
 *
 * For a button beside something else. One that fills its row cannot change
 * width, and says its words plainly.
 */
export interface SteadyLabelProps {
  /** Everything it may say. */
  of: string[]
  /** What it says now, which may also be something not on the list. */
  now: string
}

export default function SteadyLabel({ of, now }: SteadyLabelProps) {
  return (
    <span className="inline-grid justify-items-center">
      <span className="col-start-1 row-start-1">{now}</span>
      {of
        .filter(word => word !== now)
        .map(word => (
          <span key={word} aria-hidden="true" className="col-start-1 row-start-1 invisible">
            {word}
          </span>
        ))}
    </span>
  )
}
