import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import db from '../../db/db'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { useAuth } from '../../context/AuthContext'
import { useSyncManager } from '../../components/SyncManager'
import SubPageJs from '../../components/SubPage'
import ButtonJs from '../../components/ui/Button'
import EmptyStateJs, { EmptyArt } from '../../components/ui/EmptyState'
import { IconSyncing, syncedLabel } from './shared'
import { DeleteAccountSheet } from './DeleteAccount'
import type { Auth, Loose, SyncManager } from './untyped'

// Still JavaScript, so typed through untyped.ts until they are converted.
const Button = ButtonJs as Loose<typeof ButtonJs>
const EmptyState = EmptyStateJs as Loose<typeof EmptyStateJs>
const SubPage = SubPageJs as Loose<typeof SubPageJs>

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
  const { user } = useAuth() as Auth
  const { status, runSync, live } = useSyncManager() as SyncManager
  const meta = useLiveQuery(() => db.meta.toArray(), [], [])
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
     (lib/realtime.js) - and, when it is not, how soon it hears anyway. */
  const liveText = live === 'on' ? 'Changes arrive as they happen'
    : live === 'connecting' ? 'Connecting for live updates…'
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
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${live === 'on' ? 'bg-emerald-400' : 'bg-slate-300 dark:bg-slate-600'}`} aria-hidden="true" />
            {liveText}
          </p>
          <Button className="mt-5 px-6" onClick={() => runSync()} disabled={status === 'syncing'}>
            <span className="inline-flex items-center gap-2">
              <span className={status === 'syncing' ? 'animate-spin inline-flex' : 'inline-flex'}><IconSyncing size={16} /></span>
              {status === 'syncing' ? 'Syncing…' : 'Sync now'}
            </span>
          </Button>
        </div>
      ) : (
        <EmptyState
          className="mt-6"
          art="cloud"
          title="Your money, on every device"
          body="Sign in with Google to back up and sync between devices. Spendr works offline either way."
          action={<Button className="px-6" onClick={() => navigate('/login')}>Sign in with Google</Button>}
        />
      )}
      {user && (
        <div className="mx-5 mb-10 text-center">
          <Button variant="dangerTint" size="sm" className="px-5" onClick={() => setDeleting(true)}>
            Delete my account
          </Button>
          <p className="mt-2 text-12 text-slate-500 dark:text-slate-400">Deletes your cloud copy and sign-in for good.</p>
        </div>
      )}
      <DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} />
    </SubPage>
  )
}
