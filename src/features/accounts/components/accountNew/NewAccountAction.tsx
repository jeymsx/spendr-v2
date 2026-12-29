import Button from '@/shared/ui/Button'

export interface NewAccountActionProps {
  last: boolean
  saving: boolean
  save: () => void
  next: () => void
  /** What the button says on every step but the last. */
  label: string
}

/**
 * Add account on the last step, Continue on the others. Part of ../AccountNew.tsx.
 *
 * One button, two homes. Steps one and two hang it off the bottom of a
 * scrolling page; the style step puts it inside its centred group. Building
 * it once here keeps the two from drifting apart.
 *
 * w-full, not a min-width pill. At min-w-[15rem] the button was 240px in a
 * ~350px gutter, so it floated with an inch of dead space either side and
 * read as a suggestion rather than the way forward. Filling the gutter is
 * what iOS does with a primary action, and it makes the target the full
 * width of the thumb's reach.
 */
export function NewAccountAction({ last, saving, save, next, label }: NewAccountActionProps) {
  return last ? (
    <Button size="lg" block onClick={save} loading={saving}>
      Add account
    </Button>
  ) : (
    <Button size="lg" block onClick={next}>
      {/* A bank typed by hand can be longer than the button. */}
      <span className="min-w-0 truncate">{label}</span>
    </Button>
  )
}
