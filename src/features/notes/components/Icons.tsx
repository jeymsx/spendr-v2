import {
  Bold01,
  Italic01,
  Underline01,
  Strikethrough01,
  Dotpoints01,
  Pin01,
  Share01,
  SlashCircle01,
  DotsHorizontal,
  Trash01,
  Folder,
  FolderPlus,
  Tag01,
  Check,
  Plus,
  XClose,
  Sliders01,
  Edit03,
} from '@untitledui/icons'

/**
 * The editor's glyphs.
 *
 * Untitled UI's where it has one, at the app's 1.8 weight (components/
 * icons.tsx), and drawn here on the same 24 grid where it has none - a
 * numbered list, a dashed one, a checklist, indenting and a quote are not in
 * the pack. Stroke only, round caps and joins, `currentColor`, so they sit in
 * one row with the pack's without a seam.
 */

/** An Untitled UI icon: an SVG's props, and a size. */
type PackIcon = React.FC<React.SVGProps<SVGSVGElement> & { color?: string; size?: number }>

export interface NoteIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number
}

function pack(Cmp: PackIcon) {
  const Icon = ({ size = 20, ...rest }: NoteIconProps) => <Cmp size={size} strokeWidth={1.8} {...rest} />
  Icon.displayName = `NoteIcon(${Cmp.displayName ?? 'uui'})`
  return Icon
}

interface DrawnProps {
  size?: number
  children: React.ReactNode
}

function Drawn({ size = 20, children }: DrawnProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/** The drawn icons: a size, and nothing else. */
export interface DrawnIconProps {
  size?: number
}

export const IconBold = pack(Bold01)
export const IconItalic = pack(Italic01)
export const IconUnderline = pack(Underline01)
export const IconStrike = pack(Strikethrough01)
export const IconBullets = pack(Dotpoints01)
export const IconPin = pack(Pin01)
export const IconShare = pack(Share01)
export const IconMore = pack(DotsHorizontal)
export const IconBin = pack(Trash01)
export const IconFolder = pack(Folder)
export const IconFolderPlus = pack(FolderPlus)
export const IconTag = pack(Tag01)
export const IconNoLog = pack(SlashCircle01)
export const IconTick = pack(Check)
export const IconAdd = pack(Plus)
export const IconClose = pack(XClose)
export const IconSliders = pack(Sliders01)
export const IconEdit = pack(Edit03)

/** 1, 2, 3 down the left of three lines. */
export function IconNumbered({ size }: DrawnIconProps) {
  return (
    <Drawn size={size}>
      <path d="M10 6h11M10 12h11M10 18h11" />
      <path d="M4.3 4.1 5.6 3.3v5" strokeWidth={1.5} />
      <path d="M3.6 10.6a1.35 1.35 0 0 1 2.6.5c0 1-2.6 2-2.6 3.1h2.7" strokeWidth={1.5} />
      <path
        d="M3.7 16.5a1.3 1.3 0 0 1 2.4.6 1.1 1.1 0 0 1-1.1 1 1.1 1.1 0 0 1 1.1 1 1.3 1.3 0 0 1-2.4.6"
        strokeWidth={1.5}
      />
    </Drawn>
  )
}

/** Dashes down the left of three lines. */
export function IconDashes({ size }: DrawnIconProps) {
  return (
    <Drawn size={size}>
      <path d="M10 6h11M10 12h11M10 18h11M3.5 6h3M3.5 12h3M3.5 18h3" />
    </Drawn>
  )
}

/** A ticked circle and an open one, each with its line. */
export function IconChecklist({ size }: DrawnIconProps) {
  return (
    <Drawn size={size}>
      <circle cx="5.5" cy="7" r="2.6" />
      <path d="m4.3 7 .9.9 1.6-1.8" strokeWidth={1.5} />
      <circle cx="5.5" cy="17" r="2.6" />
      <path d="M11 7h10M11 17h10" />
    </Drawn>
  )
}

/** Lines pushed right. */
export function IconIndent({ size }: DrawnIconProps) {
  return (
    <Drawn size={size}>
      <path d="M11 7h10M11 12h10M11 17h10M3 8.5 6.5 12 3 15.5" />
    </Drawn>
  )
}

/** Lines pulled back left. */
export function IconOutdent({ size }: DrawnIconProps) {
  return (
    <Drawn size={size}>
      <path d="M11 7h10M11 12h10M11 17h10M6.5 8.5 3 12l3.5 3.5" />
    </Drawn>
  )
}

/** A quote's bar beside its lines. */
export function IconQuote({ size }: DrawnIconProps) {
  return (
    <Drawn size={size}>
      <path d="M4.5 5v14M9.5 8h10.5M9.5 12h10.5M9.5 16h7" />
    </Drawn>
  )
}

/** Down, and away: the keyboard. */
