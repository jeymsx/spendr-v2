/** The user_preferences row, pushed and pulled. Part of sync/sync.ts. */

import db from '@/db/db'
import {
  FORECAST_SETTINGS_KEY,
  FORECAST_FLOOR_KEY,
  readForecastSettings,
} from '@/features/insights/lib/forecastSettings'
import { TREND_SETTINGS_KEY, readTrendSettings } from '@/features/insights/lib/trendSettings'
import { SMART_LOGGING_KEY, readSmartChoice } from '@/features/logging/lib/smart/smartLogging'
import { NUDGE_KEY } from '@/features/notifications/lib/nudge'
import { PAYDAY_PLAN_KEY, readPaydayPlan } from '@/features/payday/lib/paydayPlan'
import { YEAR_PLAN_KEY, readYearPlan } from '@/features/recap/lib/yearPlan'
import { lookChosenAt } from '@/shared/lib/lookStamp'
import { DEFAULT_ACCENT } from '@/shared/lib/tones'

import { upsertWithoutUnknown } from './columns'
import { getSupabase } from './supabase'

import type { Look } from '@/shared/lib/lookStamp'
import type { RemotePreferences } from '@/types'

// ── User preferences ─────────────────────────────────────────────────────────

export async function pushPreferences(userId: string) {
  const [
    nameMeta,
    currencyMeta,
    skipMeta,
    rolloverMeta,
    nudgeMeta,
    forecastMeta,
    floorMeta,
    trendMeta,
    planMeta,
    smartMeta,
    paydayMeta,
  ] = await Promise.all([
    db.meta.get('displayName'),
    db.meta.get('currency'),
    db.meta.get('skipConfirm'),
    db.meta.get('budgetRollover'),
    db.meta.get(NUDGE_KEY),
    db.meta.get(FORECAST_SETTINGS_KEY),
    db.meta.get(FORECAST_FLOOR_KEY),
    db.meta.get(TREND_SETTINGS_KEY),
    db.meta.get(YEAR_PLAN_KEY),
    db.meta.get(SMART_LOGGING_KEY),
    db.meta.get(PAYDAY_PLAN_KEY),
  ])
  const accentColor = localStorage.getItem('accentColor') ?? DEFAULT_ACCENT
  /* 'spendr-theme' - ThemeContext namespaces its key. Theme and accent both
     live in localStorage rather than Dexie because they have to be readable
     before the database opens, or the first paint is the wrong colour. */
  const theme = localStorage.getItem('spendr-theme')
  /* The newest of the local stamps, not `now`.
     
     Sending `now` would make every push look newer than every pull, which
     defeats the comparison on the other side the moment two devices are in
     play - the second device's pull would always lose to whichever one
     synced last, regardless of who actually changed a setting. */
  const localTs = [
    nameMeta,
    currencyMeta,
    skipMeta,
    rolloverMeta,
    nudgeMeta,
    forecastMeta,
    floorMeta,
    trendMeta,
    planMeta,
    smartMeta,
    paydayMeta,
  ]
    .map(m => (m?.updatedAt ? new Date(m.updatedAt).getTime() : 0))
    .reduce((a, b) => Math.max(a, b), Math.max(lookChosenAt('theme'), lookChosenAt('accent')))
  const row: RemotePreferences = {
    user_id: userId,
    display_name: nameMeta?.value ?? null,
    currency: currencyMeta?.value ?? 'PHP',
    accent_color: accentColor,
    skip_confirm: skipMeta?.value ?? false,
    /* Both were the settings that reset themselves on a new device: theme
       never crossed at all, and budget_rollover had nowhere to go until 015.
       The second matters more than it sounds - it decides whether every
       category carries its unspent budget forward, so a fresh install
       quietly changed what the budget page reported. */
    theme: theme ?? null,
    budget_rollover: rolloverMeta?.value ?? null,
    /* The daily check-in (024). It has to reach every device, or the next
       device to upload the reminder list deletes the check-ins it did not
       know to build - see features/notifications/lib/nudge.ts. */
    daily_nudge: nudgeMeta?.value ?? null,
    /* 025. How the forecast is worked out, and its floor - so the phone and
       the laptop tell you the same thing about the next 30 days. */
    forecast_settings: forecastMeta?.value ?? null,
    forecast_floor: floorMeta?.value ?? null,
    /* 029. How the Trend chart is drawn. */
    trend_settings: trendMeta?.value ?? null,
    /* 038. The year's game plan, once taken (features/recap/lib/yearPlanStore.ts). */
    year_plan: planMeta?.value ?? null,
    /* 043. Smart logging, on or off, with the time it was chosen: this row
       has one stamp for everything in it, and a newer currency must not carry
       an older answer about what may leave the phone. */
    smart_logging: typeof smartMeta?.value === 'boolean' ? { on: smartMeta.value, at: smartMeta.updatedAt } : null,
    /* 042. The plan for this payday (features/payday/lib/paydayPlan.ts), so the
       phone and the laptop say the same thing is left to spend. */
    payday_plan: paydayMeta?.value ?? null,
    updated_at: new Date(localTs || Date.now()).toISOString(),
  }
  const { error } = await (await getSupabase()).from('user_preferences').upsert(row, { onConflict: 'user_id' })
  if (!error) return

  /* Leave out the column the database does not have yet and try again, the
     same net every other push has. A database that has not had 015 would
     otherwise fail the whole preferences push - and take the display name,
     the currency and the accent down with the two new fields. Degraded means
     theme and the carry-over switch stay on this device. */
  const { error: again } = await upsertWithoutUnknown('user_preferences', [row], { onConflict: 'user_id' }, error)
  if (again) throw new Error(`user_preferences push: ${again.message}`)
}

/**
 * @param opts  a device's first sync with an account
 *   that already has data: the account's settings win, whatever the stamps say
 */
export async function pullPreferences(userId: string, { first = false }: { first?: boolean } = {}) {
  const { data: found, error } = await (
    await getSupabase()
  )
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .single()
  if (error) {
    if (error.code === 'PGRST116') return // no row yet — first sign-in
    throw new Error(`user_preferences pull: ${error.message}`)
  }
  // Untyped, as the table holds it: the client has no schema (see fetchAllRows).
  const data: RemotePreferences | null = found
  if (!data) return

  /* ── Newer wins, which every other table already did and this did not ──
     
     This used to overwrite local unconditionally, and fullSync pulls BEFORE
     it pushes - so a preference changed since the last sync was reverted by
     the next one and then pushed back in its reverted state. Turn on "Skip
     confirmation", switch away from the app and back, and it is off again on
     both devices. Same for the display name, the currency and the accent.
     
     The fix is the rule pullSimpleTable has always used - compare updated_at
     and take the newer - which needs the local side to carry a time, so the
     three writers stamp one now. A local row with no stamp counts as 0 and
     loses, which is right: it predates this and the remote value is all the
     information there is. */
  const remoteTs = data.updated_at ? new Date(data.updated_at).getTime() : 0
  const localIsNewer = async (key: string) => {
    /* Setup stamps the name and currency as it saves them, so they beat a
       new account's defaults. Against an account with a history, those
       stamps are only the time setup ran. See sync/firstSync.ts. */
    if (first) return false
    const row = await db.meta.get(key)
    const localTs = row?.updatedAt ? new Date(row.updatedAt).getTime() : 0
    return localTs > remoteTs
  }

  if (data.display_name && !(await localIsNewer('displayName'))) {
    await db.meta.put({ key: 'displayName', value: data.display_name, updatedAt: data.updated_at })
    await db.meta.put({ key: 'userName', value: data.display_name, updatedAt: data.updated_at })
  }
  if (data.currency && !(await localIsNewer('currency'))) {
    await db.meta.put({ key: 'currency', value: data.currency, updatedAt: data.updated_at })
  }
  const lookIsNewer = (look: Look) => !first && lookChosenAt(look) > remoteTs
  if (data.accent_color && !lookIsNewer('accent')) {
    localStorage.setItem('accentColor', data.accent_color)
  }
  /* Applied on the next boot rather than this one, the same as the accent:
     both are read once when ThemeContext initialises. A pull that arrives
     mid-session leaves the colours alone until the app is next opened, which
     is the case this exists for - a reinstall, where it is opened next
     anyway. */
  if (data.theme && !lookIsNewer('theme')) {
    localStorage.setItem('spendr-theme', data.theme)
  }
  if (data.budget_rollover != null && !(await localIsNewer('budgetRollover'))) {
    await db.meta.put({ key: 'budgetRollover', value: data.budget_rollover, updatedAt: data.updated_at })
  }
  if (data.skip_confirm != null && !(await localIsNewer('skipConfirm'))) {
    await db.meta.put({ key: 'skipConfirm', value: data.skip_confirm, updatedAt: data.updated_at })
  }
  /* 'off' travels as a value, not as a null, so switching the check-in off
     on one device switches it off on the others. */
  if (data.daily_nudge != null && !(await localIsNewer(NUDGE_KEY))) {
    await db.meta.put({ key: NUDGE_KEY, value: data.daily_nudge, updatedAt: data.updated_at })
  }
  // Checked on the way in: a row written by a newer version cannot break the forecast.
  if (data.forecast_settings != null && !(await localIsNewer(FORECAST_SETTINGS_KEY))) {
    await db.meta.put({
      key: FORECAST_SETTINGS_KEY,
      value: readForecastSettings(data.forecast_settings),
      updatedAt: data.updated_at,
    })
  }
  if (
    data.forecast_floor != null &&
    Number.isFinite(Number(data.forecast_floor)) &&
    !(await localIsNewer(FORECAST_FLOOR_KEY))
  ) {
    await db.meta.put({
      key: FORECAST_FLOOR_KEY,
      value: Math.max(0, Number(data.forecast_floor)),
      updatedAt: data.updated_at,
    })
  }
  // The same: checked on the way in, so a row from a newer version cannot break the chart.
  if (data.trend_settings != null && !(await localIsNewer(TREND_SETTINGS_KEY))) {
    await db.meta.put({
      key: TREND_SETTINGS_KEY,
      value: readTrendSettings(data.trend_settings),
      updatedAt: data.updated_at,
    })
  }
  // The game plan: checked the same way, and a plan that does not read is left alone.
  const plan = data.year_plan != null ? readYearPlan(data.year_plan) : null
  if (plan && !(await localIsNewer(YEAR_PLAN_KEY))) {
    await db.meta.put({ key: YEAR_PLAN_KEY, value: plan, updatedAt: data.updated_at })
  }
  // By its own time rather than the row's: the newest answer wins, whichever device gave it.
  const smart = readSmartChoice(data.smart_logging)
  if (smart) {
    const mine = (await db.meta.get(SMART_LOGGING_KEY))?.updatedAt
    if (!mine || Date.parse(smart.at) > Date.parse(mine)) {
      await db.meta.put({ key: SMART_LOGGING_KEY, value: smart.on, updatedAt: smart.at })
    }
  }
  const payday = data.payday_plan != null ? readPaydayPlan(data.payday_plan) : null
  if (payday && !(await localIsNewer(PAYDAY_PLAN_KEY))) {
    await db.meta.put({ key: PAYDAY_PLAN_KEY, value: payday, updatedAt: data.updated_at })
  }
}
