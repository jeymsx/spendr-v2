import DateInput from '@/shared/ui/DateInput'

/**
 * The next payday inside the sentence that says it, pressed to change it. The
 * date input lies unseen over the words, as in DateField, so a phone opens
 * its own picker and a computer the app's calendar.
 */
export interface PlanDateProps {
  /** The words it stands for: "Dec 30". */
  children: React.ReactNode
  /** YYYY-MM-DD. */
  value: string
  min: string
  max: string
  onChange: (day: string) => void
}

export default function PlanDate({ children, value, min, max, onChange }: PlanDateProps) {
  return (
    <span className="relative inline-block hit-slop accent-ink font-semibold whitespace-nowrap">
      {children}
      <DateInput
        overlay
        value={value}
        min={min}
        max={max}
        onChange={e => e.target.value && onChange(e.target.value)}
        /* Chrome opens its calendar from the little icon alone, which is
           under here and unseen. */
        onClick={e => {
          try {
            e.currentTarget.showPicker?.()
          } catch {
            /* an older browser opens it by itself */
          }
        }}
        aria-label="Next payday"
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer
          [color-scheme:light] dark:[color-scheme:dark]"
      />
    </span>
  )
}
