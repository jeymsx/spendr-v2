import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useSyncManager } from '@/app/providers/SyncManager'
import { DeleteAccountSheet } from '@/features/auth/components/DeleteAccount'
import SubPage from '@/shared/components/SubPage'
import { useTable } from '@/shared/hooks/useTable'
import { useAuth } from '@/shared/providers/AuthContext'
import Button from '@/shared/ui/Button'
import EmptyState, { EmptyArt } from '@/shared/ui/EmptyState'
import { Spin } from '@/shared/ui/Spinner'
import SteadyLabel from '@/shared/ui/SteadyLabel'

import { IconSyncing, syncedLabel } from './Shared'

/**
 * Cloud sync: whether this device is signed in, when it last synced, and the
 * one button that syncs now. It was a section on Settings holding unrelated
 * rows, and moved here with the one that belongs to it; reminders went to
 * the App group.
 *
 * Signed out, the page is the case for signing in, and the way to - the app
 * works fully offline either way, and says so. It is drawn as the app's
 * other empty pages are, a glass picture over a line and a button: nothing is
 * synced yet, and this is the way out of that. Signed in, the same cloud
 * heads the card that says how sync is going.
 */
export default function SyncPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { status, runSync, live } = useSyncManager()
  const meta = useTable('meta', [])
  const read = (key: string) => ((meta ?? []).find(m => m.key === key)?.value ?? null) as string | null
  const lastSync = read('lastSync')
  // Delete my account: at the foot of the page, out of the way, where the account is.
  const [deleting, setDeleting] = useState(false)

  const state = useMemo(() => {
    if (status === 'syncing') return { text: 'Syncing…', dot: 'bg-primary animate-pulse' }
    if (status === 'error') return { text: 'The last sync failed', dot: 'bg-red-400' }
    if (lastSync) return { text: syncedLabel(lastSync), dot: 'bg-emerald-400' }
    return { text: 'Not synced yet', dot: 'bg-slate-300 dark:bg-slate-600' }
  }, [status, lastSync])

  /* Whether the cloud is telling this device what changes elsewhere
     (sync/realtime.ts) - and, when it is not, how soon it hears anyway. */
  const liveText =
    live === 'on'
      ? 'Changes arrive as they happen'
      : live === 'connecting'
        ? 'Connecting for live updates…'
        : 'Live updates are off. Changes arrive about every minute'

  return (
    <SubPage title="Cloud sync">
      {user ? (
        <div className="mx-5 mt-2 mb-8 card rounded-2xl px-5 py-6 flex flex-col items-center text-center">
          <EmptyArt name="cloud" size={80} />
          <p className="mt-2 text-17 font-semibold text-slate-900 dark:text-white">Sync is on</p>
          <p className="mt-1 flex items-center justify-center gap-2 text-13 text-slate-500 dark:text-slate-400">
            <span className={`w-2 h-2 rounded-full shrink-0 ${state.dot}`} aria-hidden="true" />
            {state.text}
          </p>
          <p className="mt-0.5 max-w-full truncate text-12 text-slate-400 dark:text-slate-500">{user.email}</p>
          <p className="mt-3 flex items-center justify-center gap-2 text-12 text-slate-500 dark:text-slate-400">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${live === 'on' ? 'bg-emerald-400' : 'bg-slate-300 dark:bg-slate-600'}`}
              aria-hidden="true"
            />
            {liveText}
          </p>
          <Button className="mt-5 px-6" onClick={() => runSync()} disabled={status === 'syncing'}>
            <span className="inline-flex items-center gap-2">
              <Spin on={status === 'syncing'} className="inline-flex">
                <IconSyncing size={16} />
              </Spin>
              <SteadyLabel of={['Sync now', 'Syncing…']} now={status === 'syncing' ? 'Syncing…' : 'Sync now'} />
            </span>
          </Button>
        </div>
      ) : (
        <EmptyState
          className="mt-6"
          art="cloud"
          title="Sync is off"
          body="Sign in with Google to back up and sync between devices. Spendr works offline either way."
          action={
            <Button className="px-6" onClick={() => navigate('/login')}>
              Sign in with Google
            </Button>
          }
        />
      )}
      {user && (
        <div className="mx-5 mb-10 text-center">
          <Button variant="dangerTint" size="sm" className="px-5" onClick={() => setDeleting(true)}>
            Delete my account
          </Button>
          <p className="mt-2 text-12 text-slate-500 dark:text-slate-400">
            Deletes your cloud copy and sign-in for good.
          </p>
        </div>
      )}
      <DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} />
    </SubPage>
  )
}
