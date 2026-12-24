/** An answer's words: `**₱4,200**` is bold, and never broken across two lines. */
export default function AskWords({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="font-bold tabular-nums whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  )
}
