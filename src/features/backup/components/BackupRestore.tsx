import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { downloadBackupJson, LAST_BACKUP_KEY } from '@/features/backup/lib/backup'
import {
  IconDatabase,
  IconDownload,
  IconShield,
  IconTrash,
  RowDivider,
  RowIcon,
  SectionCard,
  SectionHeader,
  SettingsRow,
} from '@/features/settings/components/Shared'
import { IconUpload } from '@/shared/components/Icons'
import SubPage from '@/shared/components/SubPage'
import { useMeta } from '@/shared/hooks/useTable'
import { storageKept } from '@/shared/lib/keepStorage'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import RowChevron from '@/shared/ui/RowChevron'
import Sheet from '@/shared/ui/Sheet'
import Spinner from '@/shared/ui/Spinner'

import { RestoreBackupSheet, ResetConfirmModal } from './Backup'

/**
 * Backup and restore: everything that moves your data in or out of this device
 * whole - a backup file, a restore from one, an import from a spreadsheet -
 * and, last and on its own, starting over.
 *
 * On Settings these were four rows and a Danger zone card among the things
 * you change every week. They are things you do rarely and want to get
 * right, so they have a page, and the one that cannot be undone is at the
 * foot of it, behind its own two confirmations.
 */
export default function BackupRestorePage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  // When the last file was saved here, and whether the browser keeps the data.
  const lastBackup = useMeta<string>(LAST_BACKUP_KEY) ?? null
  const [kept, setKept] = useState<boolean | null>(null)
  useEffect(() => {
    storageKept().then(setKept)
  }, [])
  // A date that does not read as one is as good as none: never "Last one Invalid Date".
  const lastAt = lastBackup ? new Date(lastBackup) : null
  const lastLine =
    lastAt && Number.isFinite(lastAt.getTime())
      ? `Last one ${lastAt.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}`
      : 'None saved on this device yet'

  async function backup() {
    if (busy) return
    setBusy(true)
    try {
      await downloadBackupJson()
      showToast('Backup downloaded')
    } catch (e) {
      console.error('[Backup] failed:', e)
      showToast('Could not make the backup. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SubPage title="Backup and restore">
      <div className="mb-8">
        <SectionHeader>Backup</SectionHeader>
        <SectionCard>
          <SettingsRow
            iconEl={
              <RowIcon color="teal">
                <IconShield />
              </RowIcon>
            }
            label="Download a backup"
            sublabel={busy ? 'Preparing download…' : lastLine}
            right={busy ? <Spinner /> : <RowChevron />}
            onTap={() => setConfirm(true)}
            disabled={busy}
          />
          <RowDivider />
          <SettingsRow
            iconEl={
              <RowIcon color="amber">
                <IconUpload />
              </RowIcon>
            }
            label="Restore from a backup"
            sublabel="Replaces what is on this device"
            right={<RowChevron />}
            onTap={() => setRestoreOpen(true)}
          />
        </SectionCard>
        {/* The browser answers a moment after the page is drawn, so the line's
            room is there before its words: two lines on a phone, one on the
            computer. Without it, Import dropped 44px as you reached for it. */}
        <p className="mx-5 mt-2 min-h-9 sm:min-h-[18px] text-12 leading-[18px] text-slate-500 dark:text-slate-400">
          {kept === null
            ? ''
            : kept
              ? 'This browser keeps your data unless you clear it.'
              : 'This browser may clear your data if the phone runs low on space, so keep a backup.'}
        </p>
      </div>

      <div className="mb-8">
        <SectionHeader>Import</SectionHeader>
        <SectionCard>
          <SettingsRow
            iconEl={
              <RowIcon color="green">
                <IconDatabase />
              </RowIcon>
            }
            label="Import transactions"
            sublabel="From a CSV file"
            right={<RowChevron />}
            onTap={() => navigate('/import')}
          />
        </SectionCard>
      </div>

      <div className="mb-8">
        <SectionHeader>Start over</SectionHeader>
        <SectionCard>
          <SettingsRow
            iconEl={
              <RowIcon color="red">
                <IconTrash />
              </RowIcon>
            }
            label="Reset app"
            sublabel="Erase everything on this device"
            right={<RowChevron />}
            onTap={() => setResetOpen(true)}
            destructive
          />
        </SectionCard>
      </div>

      <Sheet
        open={confirm}
        onClose={() => setConfirm(false)}
        z={300}
        handle={false}
        ariaLabel="Download a backup"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" size="sm" className="flex-1" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="flex-1"
              onClick={() => {
                setConfirm(false)
                backup()
              }}
            >
              Download
            </Button>
          </div>
        }
      >
        <div className="pt-6 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-teal-100 dark:bg-teal-500/20 flex items-center justify-center mx-auto text-teal-600 dark:text-white">
            <IconDownload />
          </div>
          <div className="text-center">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Download a backup?</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">Everything, including settings, in one file.</p>
          </div>
        </div>
      </Sheet>
      <RestoreBackupSheet open={restoreOpen} onClose={() => setRestoreOpen(false)} />
      <ResetConfirmModal open={resetOpen} onClose={() => setResetOpen(false)} />
    </SubPage>
  )
}
