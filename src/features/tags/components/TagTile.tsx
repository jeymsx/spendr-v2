/** What leads a tag's row, the size a category's tile is: the accent, since a tag has no colour of its own. */
export default function TagTile({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center bg-primary/[0.1] dark:bg-primary/[0.16] text-primary"
    >
      {children}
    </span>
  )
}
