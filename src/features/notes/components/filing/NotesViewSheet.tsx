import { IconFolder, IconTag, IconTick } from '@/features/notes/components/Icons'
import { useNotesPrefs } from '@/features/notes/lib/notesPrefs'
import { IconNotes } from '@/shared/components/Icons'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'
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
      <Card clip>
        <ChoiceRow
          label="All notes"
          hint="Newest first, with your folders in a row along the top"
          on={prefs.start === 'notes'}
          onPress={() => setPrefs({ start: 'notes' })}
        >
          <IconNotes size={20} />
        </ChoiceRow>
        <Divider inset="row" />
        <ChoiceRow
          label="Folders"
          hint="Your folders first. Open one to see the notes inside it"
          on={prefs.start === 'folders'}
          onPress={() => setPrefs({ start: 'folders' })}
        >
          <IconFolder size={20} />
        </ChoiceRow>
      </Card>
      <SectionLabel className="mt-5">Show</SectionLabel>
      <Card clip>
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="text-slate-500 dark:text-slate-400">
            <IconTag size={20} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-14 font-medium text-slate-800 dark:text-slate-100">Tags</span>
            <span className="block text-12 text-slate-500 dark:text-slate-400">
              A row of the tags in use, to narrow the list
            </span>
          </span>
          <Switch on={prefs.tags} label="Show tags" onChange={(on: boolean) => setPrefs({ tags: on })} />
        </div>
      </Card>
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
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPress}
      className="press press-fade w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-slate-50 dark:active:bg-white/[0.04]"
    >
      <span className="text-slate-500 dark:text-slate-400">{children}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-14 font-medium text-slate-800 dark:text-slate-100">{label}</span>
        <span className="block text-12 text-slate-500 dark:text-slate-400">{hint}</span>
      </span>
      {on && (
        <span className="text-primary">
          <IconTick size={18} />
        </span>
      )}
    </button>
  )
}
