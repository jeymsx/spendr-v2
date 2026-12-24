import { IconFolder, IconTag } from '@/features/notes/components/Icons'
import { useNotesPrefs } from '@/features/notes/lib/notesPrefs'
import { IconNotes } from '@/shared/components/Icons'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'
import Switch from '@/shared/ui/Switch'

export interface NotesViewSheetProps {
  open: boolean
  onClose: () => void
}

/**
 * The Notes list, to taste: what it opens on, and whether the tags show.
 * Each change is made as it is picked.
 */
export function NotesViewSheet({ open, onClose }: NotesViewSheetProps) {
  const [prefs, setPrefs] = useNotesPrefs()
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Notes view"
      footer={
        <Button block onClick={onClose}>
          Done
        </Button>
      }
    >
      <SectionLabel>Open Notes to</SectionLabel>
      <SheetList>
        <ChoiceRow
          label="All notes"
          hint="Newest first, folders along the top"
          on={prefs.start === 'notes'}
          onPress={() => setPrefs({ start: 'notes' })}
        >
          <IconNotes size={20} />
        </ChoiceRow>
        <ChoiceRow
          label="Folders"
          hint="Folders first"
          on={prefs.start === 'folders'}
          onPress={() => setPrefs({ start: 'folders' })}
        >
          <IconFolder size={20} />
        </ChoiceRow>
      </SheetList>
      <SectionLabel className="mt-5">Show</SectionLabel>
      <SheetList>
        <ListRow
          icon={<IconTag size={20} />}
          title="Tags"
          sub="Filter notes by tag"
          right={<Switch on={prefs.tags} label="Show tags" onChange={(on: boolean) => setPrefs({ tags: on })} />}
        />
      </SheetList>
    </Sheet>
  )
}

interface ChoiceRowProps {
  label: string
  hint: string
  on: boolean
  onPress: () => void
  children: React.ReactNode
}

/** One of two ways, with what it does. */
function ChoiceRow({ label, hint, on, onPress, children }: ChoiceRowProps) {
  return <ListRow role="radio" onClick={onPress} icon={children} title={label} sub={hint} picked={on} />
}
