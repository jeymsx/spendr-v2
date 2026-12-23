import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import { useNewFeedback } from '@/features/feedback/hooks/useNewFeedback'
import { clearCrashes, crashReport, readCrashes } from '@/features/feedback/lib/crashLog'
import { primeYearMusic } from '@/features/recap/lib/year/yearMusic'
import { IconGiftUI, IconWarning } from '@/shared/components/Icons'
import SubPage from '@/shared/components/SubPage'
import { useIsDeveloper } from '@/shared/hooks/useIsDeveloper'
import { shareOrCopy } from '@/shared/lib/share'
import Button from '@/shared/ui/Button'
import RowChevron from '@/shared/ui/RowChevron'
import Sheet from '@/shared/ui/Sheet'

import { IconInbox, IconPalette, RowDivider, RowIcon, SectionCard, SettingsRow } from './Shared'

/**
 * What only the person who builds Spendr sees (shared/lib/developer.ts): what
 * people have sent, this device's error log, the design system, and the year's
 * Wrapped ahead of time. Anyone else is sent back to Settings.
 *
 * They were four rows in Settings' Help & about, more than that group had for
 * everybody, so the developer's Settings read as a longer page than the one
 * people use. A computer still lists them in its overview, where there is room.
 */
export default function Developer() {
  const navigate = useNavigate()
  const developer = useIsDeveloper()
  const newReports = useNewFeedback()
  /* Read once on mount rather than subscribed to: it is localStorage, not
     Dexie, and a crash while you are sitting here would take this page with it
     anyway. */
  const [crashes, setCrashes] = useState(() => readCrashes())
  const [crashesOpen, setCrashesOpen] = useState(false)
  const [crashNote, setCrashNote] = useState('')
  const year = new Date().getFullYear()

  if (!developer) return <Navigate to="/settings" replace />

  return (
    <SubPage title="Developer">
      <div className="mt-2 mb-8">
        <SectionCard>
          <SettingsRow
            iconEl={
              <RowIcon color="violet">
                <IconInbox />
              </RowIcon>
            }
            label="Bug reports & ideas"
            sublabel={newReports == null ? undefined : newReports ? `${newReports} new` : 'Nothing new'}
            right={<RowChevron />}
            onTap={() => navigate('/settings/feedback')}
          />
          <RowDivider />
          <SettingsRow
            iconEl={
              <RowIcon color={crashes.length ? 'red' : 'slate'}>
                <IconWarning size={16} />
              </RowIcon>
            }
            label="Error log"
            sublabel={
              crashes.length
                ? `${crashes.length} error${crashes.length === 1 ? '' : 's'} on this device`
                : 'Nothing on this device'
            }
            right={<RowChevron />}
            onTap={() => setCrashesOpen(true)}
          />
          <RowDivider />
          <SettingsRow
            iconEl={
              <RowIcon color="blue">
                <IconPalette />
              </RowIcon>
            }
            label="Design system"
            sublabel="Tokens, rules, components"
            right={<RowChevron />}
            onTap={() => navigate('/design-system')}
          />
          <RowDivider />
          {/* The year so far as its Wrapped, on real data, before January 1:
              for trying it out. Taking its plan saves nothing (year/YearPage.tsx). */}
          <SettingsRow
            iconEl={
              <RowIcon color="amber">
                <IconGiftUI />
              </RowIcon>
            }
            label={`${year} Wrapped preview`}
            sublabel="The year so far, as a story"
            right={<RowChevron />}
            onTap={() => {
              primeYearMusic()
              navigate(`/wrapped/${year}?preview`)
            }}
          />
        </SectionCard>
      </div>

      {/* The error log: what this device noticed, and a way to
          move it to wherever it is being looked at. Everything in it stays on
          this phone until then. Everyone else's goes with a bug report. */}
      <Sheet
        open={crashesOpen}
        onClose={() => {
          setCrashesOpen(false)
          setCrashNote('')
        }}
        /* A height of its own only with a log to scroll: that docks it. With
           nothing in it, it is a short card, and floats like one. */
        maxHeight={crashes.length ? '78dvh' : null}
        title="Error log"
        footer={
          crashes.length > 0 ? (
            <div className="flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  clearCrashes()
                  setCrashes([])
                  setCrashesOpen(false)
                }}
              >
                Clear
              </Button>
              <Button
                className="flex-[2]"
                onClick={async () => {
                  const outcome = await shareOrCopy('Spendr error log', crashReport(crashes))
                  setCrashNote(
                    outcome === 'copied'
                      ? 'Copied - paste it where you need it.'
                      : outcome === 'failed'
                        ? 'Could not copy it on this browser.'
                        : '',
                  )
                }}
              >
                Share the log
              </Button>
            </div>
          ) : null
        }
      >
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mb-3">
          {crashes.length
            ? 'Errors Spendr noticed on this device, kept here only.'
            : 'Nothing has gone wrong that Spendr noticed on this device.'}
        </p>
        {crashNote && <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-3">{crashNote}</p>}
        <div className="flex flex-col gap-2">
          {crashes.map((c, i) => (
            <div key={i} className="px-3.5 py-3 rounded-2xl bg-slate-50 dark:bg-white/[0.04]">
              <p className="text-13 font-semibold text-slate-800 dark:text-white break-words">{c.message}</p>
              <p className="text-11 text-slate-400 dark:text-slate-500 mt-0.5">
                {new Date(c.last).toLocaleString('en-PH', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                {' · '}
                {c.route || '/'}
                {c.count > 1 ? ` · ${c.count} times` : ''}
              </p>
            </div>
          ))}
        </div>
      </Sheet>
    </SubPage>
  )
}
