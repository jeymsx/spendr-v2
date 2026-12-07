import { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

/* Everything below used to live in this file. It moved to ./settings/shared so
   the feature modules extracted alongside it could share one SettingsRow
   rather than each growing its own. Re-exported at the bottom, because
   features/settings/components/desktop/WebSettings.tsx imports ACCENT_COLORS and buildAndDownloadCSV from
   here and there is no reason to make it care where they went. */
import { useSyncManager } from '@/app/providers/SyncManager'
import db from '@/db/db'
import { TRASH_DAYS } from '@/db/trash'
import { useAchievements } from '@/features/achievements/components/AchievementContext'
import { RestoreBackupSheet, ResetConfirmModal } from '@/features/backup/components/Backup'
import { BudgetManagerSheet, BudgetsPage } from '@/features/budget/components/Budgets'
import { CategoryManagerSheet, CategoriesPage } from '@/features/categories/components/Categories'
import FeedbackSheet from '@/features/feedback/components/FeedbackSheet'
import { useFeedback } from '@/features/feedback/hooks/useFeedback'
import { useNewFeedback } from '@/features/feedback/hooks/useNewFeedback'
import { clearCrashes, crashReport, readCrashes } from '@/features/feedback/lib/crashLog'
import HelpGlyph from '@/features/help/components/HelpGlyph'
import { useAppLock } from '@/features/lock/components/LockGate'
import { lockSummary } from '@/features/lock/lib/appLock'
import { TemplateManagerSheet, TemplatesPage } from '@/features/logging/components/Templates'
import { RemindersRow, RemindersSheet, useReminderSettings } from '@/features/notifications/components/Reminders'
import { InstallRow, InstallSheet, useInstallSettings } from '@/features/onboarding/components/Install'
import { primeYearMusic } from '@/features/recap/lib/year/yearMusic'
import { DedupeSheet } from '@/features/transactions/components/Dedupe'
import { planDedupe } from '@/features/transactions/lib/dedupe'
import {
  IconTemplate,
  IconInfo,
  IconWarning,
  IconRates,
  IconTrash,
  IconPalette,
  IconGiftUI,
} from '@/shared/components/Icons'
import PageHeader from '@/shared/components/PageHeader'
import { toggleProbe } from '@/shared/components/ViewportProbe'
import { useBack } from '@/shared/hooks/useBack'
import { useIsDeveloper } from '@/shared/hooks/useIsDeveloper'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import useRates from '@/shared/hooks/useRates'
import { rateAge } from '@/shared/lib/money/fx'
import { shareOrCopy } from '@/shared/lib/share'
import { useAuth } from '@/shared/providers/AuthContext'
import { useTheme } from '@/shared/providers/ThemeContext'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'
import { isSupabaseConfigured } from '@/sync/supabase'

import { PolicySheet } from './Policy'
import { ProfileSheet } from './Profile'
import {
  APP_VERSION,
  ACCENT_COLORS,
  buildAndDownloadCSV,
  syncedLabel,
  IconTag,
  IconCloud,
  IconFileText,
  IconTarget,
  IconFeedback,
  IconInbox,
  IconLogOut,
  IconReport,
  IconShield,
  IconSliders,
  IconFaceId,
  SectionHeader,
  RowDivider,
  SectionCard,
  RowIcon,
  RowChevron,
  SettingsRow,
} from './Shared'
import { ProfileHero, AchievementsCard } from './Top'

// ── Main Settings page ─────────────────────────────────────────────────────────

/**
 * Settings, as four groups under who you are.
 *
 * ── Why it was reorganised ──
 *
 * It had grown to eight cards and up to seventeen rows, and the groups had
 * stopped meaning anything: Manage held two settings and two places to go,
 * Sync held cloud sync and push reminders, and restoring a
 * backup, resetting the app and signing out each had a card of their own
 * among the things you change every week.
 *
 * So, top to bottom, in the order you come here for them:
 *
 *   you          the profile, centred, and Achievements as the one featured
 *                card - somewhere to go, not a setting
 *   Manage       the shape of your money: categories, limits, templates, and
 *                exchange rates when you hold another currency
 *   App          how Spendr looks and behaves, reminders, and sync
 *   Data & Reports  reports and exports, and backup and restore - each a page,
 *                with the things you rarely do and want to get right inside
 *   Help & About reporting a problem, and the fine print
 *
 * and signing out, quietly, at the foot. Rows say what they are; a second
 * line appears only when it has something live to say.
 */
export default function Settings() {
  const navigate = useNavigate()
  const back = useBack('/')
  const { theme, style, accentColor } = useTheme()
  const { showToast } = useToast()

  // The error log and the way to send it, and the keyboard readout, are for the developer (shared/lib/developer.ts).
  const developer = useIsDeveloper()
  /* The version, tapped five times inside two seconds. */
  const versionTaps = useRef<number[]>([])
  function tapVersion() {
    // A tool for whoever builds the app (shared/lib/developer.ts); nothing happens for anyone else.
    if (!developer) return
    const now = Date.now()
    versionTaps.current = [...versionTaps.current.filter(t => now - t < 2000), now]
    if (versionTaps.current.length < 5) return
    versionTaps.current = []
    showToast(toggleProbe() ? 'Viewport readout on' : 'Viewport readout off')
  }
  const { user, signOut } = useAuth()
  const { status: syncStatus } = useSyncManager()
  const reminders = useReminderSettings(user)
  const install = useInstallSettings()
  const appLock = useAppLock()

  const [dedupeOpen, setDedupeOpen] = useState(false)
  const [policyOpen, setPolicyOpen] = useState<'privacy' | 'terms' | null>(null)
  /* Read once on mount rather than subscribed to: it is localStorage, not
     Dexie, and a crash while you are sitting on Settings would take this page
     with it anyway. */
  const [crashes, setCrashes] = useState(() => readCrashes())
  const [crashesOpen, setCrashesOpen] = useState(false)
  const [crashNote, setCrashNote] = useState('')
  const [legalOpen, setLegalOpen] = useState(false)
  // Report a bug, for everyone; and for the developer, how many are waiting (features/feedback/lib/feedback.ts).
  const feedback = useFeedback()
  const newReports = useNewFeedback()
  const [loggingOut, setLoggingOut] = useState(false)
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)

  const meta = useLiveQuery(() => db.meta.toArray(), [], [])
  const displayName = useMemo(() => ((meta ?? []).find(m => m.key === 'displayName')?.value ?? '') as string, [meta])
  const currency = useMemo(() => ((meta ?? []).find(m => m.key === 'currency')?.value ?? 'PHP') as string, [meta])
  const lastSync = useMemo(() => ((meta ?? []).find(m => m.key === 'lastSync')?.value ?? null) as string | null, [meta])

  /* Rates, and whether this ledger needs any. See shared/hooks/useRates.ts. */
  const fx = useRates()

  /* The count the Achievements page shows, from the one evaluation the
     layout already runs - so the two can never disagree. */
  const achievements = useAchievements()

  /* How many rows are stored more than once. Live, because merging them
     should make the row that offers it disappear rather than sit there
     claiming work that is done. planDedupe is pure and runs over three small
     tables, so this costs a pass over a few dozen rows. */
  const dupPlan = useLiveQuery(
    async () => {
      const [debts, recurring, templates] = await Promise.all([
        db.debts.toArray(),
        db.recurring.toArray(),
        db.templates.toArray(),
      ])
      return planDedupe({ debts, recurring, templates })
    },
    [],
    null,
  )
  const dupCount = dupPlan?.total ?? 0
  const trashCount = useLiveQuery(() => db.trash.count(), [], 0)

  const accentName = ACCENT_COLORS.find(c => c.hex === accentColor)?.name ?? 'Custom'
  const syncSub = !user
    ? 'Off · sign in to sync'
    : syncStatus === 'syncing'
      ? 'Syncing…'
      : syncStatus === 'error'
        ? 'The last sync failed'
        : syncedLabel(lastSync)

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await signOut()
      // Stay in the app - it works offline without an account.
      setLoggingOut(false)
    } catch (e) {
      console.error('[Settings] logout failed:', e)
      showToast('Sign-out failed', 'error')
      setLoggingOut(false)
    }
  }

  return (
    <div className="pb-10">
      {/* The header every subpage has: Back, and the title beside it in the
          centre, pinned while the page scrolls. It was a Back button with a
          large title under it, the one page drawn that way. subpage-back (in
          PageHeader) is what the desktop hides, where Settings is a section
          of its own. */}
      <PageHeader title="Settings" onBack={back} />

      <ProfileHero
        name={displayName || user?.email?.split('@')[0] || 'You'}
        email={user?.email ?? null}
        currency={currency}
        onOpen={() => navigate('/settings/profile')}
      />

      <AchievementsCard state={achievements} onOpen={() => navigate('/achievements')} />

      {/* ══ MANAGE ══ the shape of your money */}
      <div className="mb-8">
        <SectionHeader>Manage</SectionHeader>
        <SectionCard>
          <SettingsRow
            iconEl={
              <RowIcon color="amber">
                <IconTag />
              </RowIcon>
            }
            label="Categories"
            right={<RowChevron />}
            onTap={() => navigate('/settings/categories')}
          />
          <RowDivider />
          <SettingsRow
            iconEl={
              <RowIcon color="green">
                <IconTarget />
              </RowIcon>
            }
            label="Budget limits"
            right={<RowChevron />}
            onTap={() => navigate('/settings/budgets')}
          />
          <RowDivider />
          <SettingsRow
            iconEl={
              <RowIcon color="violet">
                <IconTemplate />
              </RowIcon>
            }
            label="Quick templates"
            right={<RowChevron />}
            onTap={() => navigate('/settings/templates')}
          />
          {/* Only for a ledger that holds a foreign account: a peso-only
              ledger has no rate, and telling someone their rates are eight
              days old when nothing on their screen depends on one is noise.
              useRates decides; this only draws it. */}
          {fx.needed && (
            <>
              <RowDivider />
              <SettingsRow
                iconEl={
                  <RowIcon color="teal">
                    <IconRates />
                  </RowIcon>
                }
                label="Exchange rates"
                sublabel={
                  fx.error
                    ? 'Could not reach the rate service'
                    : fx.table
                      ? `${fx.foreign.join(', ')} · updated ${rateAge(fx.table)}`
                      : `${fx.foreign.join(', ')} · not downloaded yet`
                }
                right={
                  <span className="flex items-center gap-2">
                    {(fx.stale || fx.error) && (
                      <span className="text-11 font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        {fx.error ? 'retry' : 'stale'}
                      </span>
                    )}
                    <RowChevron />
                  </span>
                }
                onTap={() => navigate('/settings/rates')}
              />
            </>
          )}
        </SectionCard>
      </div>

      {/* ══ APP ══ how Spendr looks and behaves, and keeps in step */}
      <div className="mb-8">
        <SectionHeader>App</SectionHeader>
        <SectionCard>
          {/* Only while there is something to do: gone once Spendr is
              opened from the Home Screen. */}
          {install.shown && (
            <>
              <InstallRow s={install} />
              <RowDivider />
            </>
          )}
          <SettingsRow
            iconEl={
              <RowIcon color="violet">
                <IconSliders />
              </RowIcon>
            }
            label="Preferences"
            sublabel={[
              theme === 'dark' ? 'Dark' : 'Light',
              style === 'flat' ? (theme === 'dark' ? 'Lights out' : 'Clean') : 'Vivid',
              accentName,
            ].join(' · ')}
            right={<RowChevron />}
            onTap={() => navigate('/settings/preferences')}
          />
          <RowDivider />
          <SettingsRow
            iconEl={
              <RowIcon color="green">
                <IconFaceId />
              </RowIcon>
            }
            label="App lock"
            sublabel={lockSummary(appLock.config)}
            right={<RowChevron />}
            onTap={() => navigate('/settings/app-lock')}
          />
          {/* Push reminders need the server that sends them. */}
          {isSupabaseConfigured && (
            <>
              <RowDivider />
              <RemindersRow r={reminders} />
            </>
          )}
          <RowDivider />
          <SettingsRow
            iconEl={
              <RowIcon color="blue">
                <IconCloud />
              </RowIcon>
            }
            label="Cloud sync"
            sublabel={syncSub}
            right={<RowChevron />}
            onTap={() => navigate('/settings/sync')}
          />
        </SectionCard>
      </div>

      {/* ══ DATA & REPORTS ══ */}
      <div className="mb-8">
        <SectionHeader>Data & reports</SectionHeader>
        <SectionCard>
          {/* Only when there is something to do. A permanent "Merge
              duplicates" row on a database with none is a standing
              accusation that something is wrong. */}
          {dupCount > 0 && (
            <>
              <SettingsRow
                iconEl={
                  <RowIcon color="amber">
                    <IconWarning size={16} />
                  </RowIcon>
                }
                label="Merge duplicates"
                sublabel={`${dupCount} row${dupCount === 1 ? '' : 's'} stored more than once`}
                right={<RowChevron />}
                onTap={() => setDedupeOpen(true)}
              />
              <RowDivider />
            </>
          )}
          <SettingsRow
            iconEl={
              <RowIcon color="blue">
                <IconReport />
              </RowIcon>
            }
            label="Reports & exports"
            right={<RowChevron />}
            onTap={() => navigate('/settings/reports')}
          />
          <RowDivider />
          <SettingsRow
            iconEl={
              <RowIcon color="teal">
                <IconShield />
              </RowIcon>
            }
            label="Backup & restore"
            right={<RowChevron />}
            onTap={() => navigate('/settings/backup')}
          />
          <RowDivider />
          {/* Deleted transactions, kept thirty days to put back - synced, and
              in backups. Also at the foot of Transactions while it holds
              anything. */}
          <SettingsRow
            iconEl={
              <RowIcon color="slate">
                <IconTrash size={16} />
              </RowIcon>
            }
            label="Recently deleted"
            sublabel={trashCount ? `${trashCount} deleted, kept ${TRASH_DAYS} days` : 'Empty'}
            right={<RowChevron />}
            onTap={() => navigate('/transactions/deleted')}
          />
        </SectionCard>
      </div>

      {/* ══ HELP & ABOUT ══ */}
      <div className="mb-8">
        <SectionHeader>Help & about</SectionHeader>
        <SectionCard>
          <SettingsRow
            iconEl={
              <RowIcon color="blue">
                <HelpGlyph name="help" size={17} />
              </RowIcon>
            }
            label="Help centre"
            sublabel="Answers to everything Spendr does"
            right={<RowChevron />}
            onTap={() => navigate('/help')}
          />
          <RowDivider />
          {/* Everyone's: it reaches the developer's inbox below (features/feedback/lib/feedback.ts). */}
          <SettingsRow
            iconEl={
              <RowIcon color="amber">
                <IconFeedback />
              </RowIcon>
            }
            label="Report a bug"
            sublabel="Or suggest an idea"
            right={<RowChevron />}
            onTap={() => feedback.show('bug')}
          />
          <RowDivider />
          {/* The developer's: what people have sent, and this device's own
              error log. To anyone else a log of stack frames is homework
              (shared/lib/developer.ts). */}
          {developer && (
            <>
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
                label={`${new Date().getFullYear()} Wrapped preview`}
                sublabel="The year so far, as a story"
                right={<RowChevron />}
                onTap={() => {
                  primeYearMusic()
                  navigate(`/wrapped/${new Date().getFullYear()}?preview`)
                }}
              />
              <RowDivider />
            </>
          )}
          <SettingsRow
            iconEl={
              <RowIcon color="slate">
                <IconFileText />
              </RowIcon>
            }
            label="Privacy & terms"
            right={<RowChevron />}
            onTap={() => setLegalOpen(true)}
          />
        </SectionCard>
      </div>

      {user && (
        <div className="px-5 mb-10 flex justify-center">
          <Button
            variant="dangerTint"
            className="px-6"
            onClick={() => setShowSignOutConfirm(true)}
            disabled={loggingOut}
          >
            <span className="inline-flex items-center gap-2">
              <IconLogOut size={17} />
              {loggingOut ? 'Signing out…' : 'Sign out'}
            </span>
          </Button>
        </div>
      )}

      {/* ══ Spendr footer (no card) ══ */}
      <div className="px-5 pb-8 flex flex-col items-center gap-3 text-center">
        {/* The mark is transparent: a radius rounds nothing, and a drop shadow
            falls from its bounding box rather than from the shape. */}
        <img src="/icons/icon-192.png" alt="Spendr" width={56} height={56} className="w-14 h-14" />
        <p className="text-base font-bold text-slate-800 dark:text-white tracking-tight">Spendr</p>
        <p className="text-11 text-slate-400 dark:text-slate-500 leading-relaxed max-w-[260px]">
          Spendr is an independent tool and is not affiliated with any financial institutions mentioned within the app.
        </p>
        <p className="text-11 text-slate-400 dark:text-slate-500">
          {/* Five taps on the version: the keyboard readout, on or off
              (shared/components/ViewportProbe.tsx). Not a control, on purpose.
              design-ok: a hidden developer tap, so no role, no focus and no
              press; a button here would announce a control nobody else has. */}
          © {new Date().getFullYear()} James Sablay · <span onClick={tapVersion}>v{APP_VERSION}</span>
          {' · '}
          <button
            type="button"
            onClick={() => navigate('/settings/changelog')}
            className="relative hit-slop [--hit-x:-8px] font-semibold accent-ink underline-offset-2 active:underline"
          >
            What’s new
          </button>
        </p>
      </div>

      {/* ── Sheets ── */}

      {/* Sign out. Rendered unconditionally: the flag going false is what
          starts the exit, and a parent that unmounts on that same render never
          lets the animation play. */}
      <Sheet
        open={showSignOutConfirm}
        onClose={() => setShowSignOutConfirm(false)}
        z={300}
        scrim={60}
        handle={false}
        dismissible={!loggingOut}
        ariaLabel="Sign out"
        footer={
          <div className="flex gap-3">
            <Button
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={() => setShowSignOutConfirm(false)}
              disabled={loggingOut}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              className="flex-1"
              onClick={async () => {
                await handleLogout()
                setShowSignOutConfirm(false)
              }}
              disabled={loggingOut}
            >
              {loggingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          </div>
        }
      >
        <div className="pt-6 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-500 dark:text-white">
            <IconLogOut size={22} />
          </div>
          <div className="text-center">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Sign out?</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Your data stays on this device. You can sign back in anytime to sync again.
            </p>
          </div>
        </div>
      </Sheet>

      {/* The developer's error log: what this device noticed, and a way to
          move it to wherever it is being looked at. Everything in it stays on
          this phone until then. Everyone else's goes with a bug report. */}
      <Sheet
        open={developer && crashesOpen}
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

      {/* Privacy & terms. ariaLabel rather than title: this panel's heading is
          a small caption, not Sheet's 17px title. */}
      <Sheet open={legalOpen} onClose={() => setLegalOpen(false)} z={100} scrim={45} ariaLabel="Privacy and terms">
        <div className="pb-1">
          <SectionLabel inset="none" gap="loose">
            Privacy & terms
          </SectionLabel>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => {
                setLegalOpen(false)
                setTimeout(() => setPolicyOpen('privacy'), 60)
              }}
              className="flex items-center gap-4 px-4 py-3.5 rounded-2xl text-left bg-slate-50 dark:bg-white/[0.04] active:bg-slate-100 dark:active:bg-white/[0.08] transition-colors"
            >
              <RowIcon color="slate">
                <IconFileText />
              </RowIcon>
              <span className="flex-1 text-sm font-semibold text-slate-800 dark:text-white">Privacy policy</span>
              <RowChevron />
            </button>
            <button
              onClick={() => {
                setLegalOpen(false)
                setTimeout(() => setPolicyOpen('terms'), 60)
              }}
              className="flex items-center gap-4 px-4 py-3.5 rounded-2xl text-left bg-slate-50 dark:bg-white/[0.04] active:bg-slate-100 dark:active:bg-white/[0.08] transition-colors"
            >
              <RowIcon color="slate">
                <IconInfo />
              </RowIcon>
              <span className="flex-1 text-sm font-semibold text-slate-800 dark:text-white">Terms of use</span>
              <RowChevron />
            </button>
          </div>
        </div>
      </Sheet>

      <FeedbackSheet f={feedback} />
      <DedupeSheet open={dedupeOpen} onClose={() => setDedupeOpen(false)} />
      <PolicySheet open={!!policyOpen} type={policyOpen} onClose={() => setPolicyOpen(null)} />
      {isSupabaseConfigured && <RemindersSheet r={reminders} />}
      <InstallSheet s={install} />
    </div>
  )
}

/* ── The public surface ──────────────────────────────────────────────────────
   Unchanged by the reorganisation, on purpose. Two files import from
   './pages/Settings' - features/settings/components/desktop/WebSettings.tsx for the managers it reuses,
   and App.tsx for the route pages - and neither has any business knowing that
   this file stopped being where the code lives. */
export { ACCENT_COLORS, buildAndDownloadCSV }
export { CategoriesPage, CategoryManagerSheet }
export { BudgetsPage, BudgetManagerSheet }
export { TemplatesPage, TemplateManagerSheet }
export { ProfileSheet }
export { RestoreBackupSheet, ResetConfirmModal }
export { PolicySheet }
