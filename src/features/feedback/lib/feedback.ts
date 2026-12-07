import { APP_VERSION } from '@/features/settings/lib/release'
import { getSupabase, isSupabaseConfigured } from '@/sync/supabase'

import type { CrashEntry } from './crashLog'

/**
 * Reports and ideas, sent from the app to the person who makes it.
 *
 * ── Why not email ──
 *
 * "Report a problem" used to put a report together and hand it to the share
 * sheet, to be pasted into a message to somebody - so a bug found on someone
 * else's phone reached the developer only if they also knew where to send it,
 * and an idea had nowhere to go at all. Now it goes to the cloud's `feedback`
 * table (034_feedback.sql), and the developer reads every one in Settings on
 * their own account (features/feedback/components/Feedback.tsx).
 *
 * ── What goes with it ──
 *
 * What the person wrote, the version, and a line on the device - phone or
 * computer, Home Screen app or browser - because "it does not work" is half a
 * report without them. The errors Spendr noticed on the device go too, but
 * only with a bug, and only when the person leaves that switched on. Who sent
 * it is filled in by the database from the account, so it can be answered.
 * None of the money - no transaction, account or balance - is ever included.
 */
export type FeedbackKind = 'bug' | 'idea' | 'other'
export type FeedbackStatus = 'new' | 'done'

/** What a report says about the device it came from (deviceInfo). */
export interface DeviceInfo {
  layout: 'computer' | 'phone'
  installed: boolean
  screen: string | null
  language: string | null
  ua: string
}

/** The browser, as deviceInfo reads it: injectable, so a test can be any device. */
export interface DeviceEnv {
  doc?: { documentElement?: { classList?: { contains(name: string): boolean } } } | null
  nav?: { standalone?: boolean; language?: string; userAgent?: string } | null
  win?: {
    matchMedia?: (query: string) => { matches: boolean } | null | undefined
    screen?: { width: number; height: number }
  } | null
}

/** One error from the device's log, as it goes with a report (logForReport). */
export type ReportedError = Pick<
  CrashEntry,
  'message' | 'where' | 'route' | 'version' | 'at' | 'last' | 'count' | 'stack'
>

/** A row of `feedback` as the inbox reads it. */
export interface FeedbackRow {
  id: number
  kind: FeedbackKind
  message: string
  app_version: string | null
  device: Partial<DeviceInfo> | null
  error_log: ReportedError[] | null
  sender_email: string | null
  sender_name: string | null
  status: FeedbackStatus
  created_at: string
  done_at: string | null
}

/** A report on its way up: the database fills in who sent it, and when. */
export interface NewFeedback {
  kind: string
  message: string
  app_version: string
  device: Partial<DeviceInfo>
  error_log: ReportedError[] | null
}

/** The table's limit on what one report may say (034). */
export const MAX_MESSAGE = 5000

/** The three kinds, in the order the form offers them. */
export const FEEDBACK_KINDS = [
  { value: 'bug', label: 'Bug', placeholder: 'What happened, and what did you expect?' },
  { value: 'idea', label: 'Idea', placeholder: 'What would you like Spendr to do?' },
  { value: 'other', label: 'Other', placeholder: 'What’s on your mind?' },
] as const

export const kindLabel = (kind: string) => FEEDBACK_KINDS.find(k => k.value === kind)?.label ?? 'Other'

/** What the form is called, by what is being sent. */
export const feedbackTitle = (kind: string) =>
  kind === 'idea' ? 'Suggest an idea' : kind === 'other' ? 'Send a message' : 'Report a bug'

/**
 * What the device is, for the report: enough to reproduce a layout bug, and
 * nothing that identifies the person (the account does that).
 *
 * @param env  the browser, injectable for tests
 */
export function deviceInfo(env: DeviceEnv = {}): DeviceInfo {
  const doc = env.doc ?? (typeof document === 'undefined' ? null : document)
  // Read as DeviceEnv's navigator: Safari's `standalone` is not in the DOM types.
  const nav: DeviceEnv['nav'] = env.nav ?? (typeof navigator === 'undefined' ? null : navigator)
  const win = env.win ?? (typeof window === 'undefined' ? null : window)
  let standalone = false
  try {
    standalone = !!(win?.matchMedia?.('(display-mode: standalone)')?.matches || nav?.standalone)
  } catch {
    /* no matchMedia */
  }
  return {
    layout: doc?.documentElement?.classList?.contains('web') ? 'computer' : 'phone',
    installed: standalone,
    screen: win?.screen ? `${win.screen.width}×${win.screen.height}` : null,
    language: nav?.language ?? null,
    ua: String(nav?.userAgent ?? '').slice(0, 400),
  }
}

/**
 * The device in a few words, for the inbox: "iPhone · Home Screen app",
 * "Windows · Chrome · computer layout".
 */
export function describeDevice(device: Partial<DeviceInfo> | null | undefined) {
  if (!device) return ''
  const ua = String(device.ua ?? '')
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Macintosh/.test(ua)
          ? 'Mac'
          : /Windows/.test(ua)
            ? 'Windows'
            : /Linux/.test(ua)
              ? 'Linux'
              : ''
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /SamsungBrowser/.test(ua)
      ? 'Samsung Internet'
      : /Firefox|FxiOS/.test(ua)
        ? 'Firefox'
        : /Chrome|CriOS/.test(ua)
          ? 'Chrome'
          : /Safari/.test(ua)
            ? 'Safari'
            : ''
  return [os, device.installed ? 'Home Screen app' : browser, device.layout === 'computer' ? 'computer layout' : '']
    .filter(Boolean)
    .join(' · ')
}

/**
 * The errors Spendr noticed, as they go with a report: the first frames of
 * each stack, not the whole of it. The table caps the log at 60 KB.
 */
export function logForReport(crashes: CrashEntry[] | null | undefined): ReportedError[] {
  return (crashes ?? []).slice(0, 20).map(c => ({
    message: String(c.message ?? '').slice(0, 500),
    where: c.where,
    route: c.route,
    version: c.version,
    at: c.at,
    last: c.last,
    count: c.count,
    stack: String(c.stack ?? '')
      .split('\n')
      .slice(0, 8)
      .join('\n')
      .slice(0, 1200),
  }))
}

/** What a report is made from: what the form says, and what goes with it. */
export interface FeedbackInput {
  kind: string
  message: string
  crashes?: CrashEntry[]
  attachLog?: boolean
  device?: Partial<DeviceInfo>
  version?: string
}

/** The row a report is sent as - or why it cannot be. */
export function feedbackRow({
  kind,
  message,
  crashes = [],
  attachLog = false,
  device = deviceInfo(),
  version = APP_VERSION,
}: FeedbackInput): { row: NewFeedback } | { error: string } {
  const text = String(message ?? '').trim()
  if (!text) return { error: 'Write something first.' }
  if (text.length > MAX_MESSAGE)
    return { error: `That is over ${MAX_MESSAGE.toLocaleString('en-US')} characters. Try a shorter one.` }
  const k: string = FEEDBACK_KINDS.some(x => x.value === kind) ? kind : 'other'
  const log = k === 'bug' && attachLog && crashes.length ? logForReport(crashes) : null
  return { row: { kind: k, message: text, app_version: version, device, error_log: log } }
}

/** Whether this device can send a report from the app: the cloud is set up. */
export const canSendFeedback = () => isSupabaseConfigured

/** Send one. Throws with words a person can read when it does not go. */
export async function sendFeedback(input: FeedbackInput) {
  const built = feedbackRow(input)
  if ('error' in built) throw new Error(built.error)
  const { error } = await (await getSupabase()).from('feedback').insert(built.row)
  if (!error) return
  if (/rate limit/i.test(error.message ?? '')) throw new Error('That’s a lot of reports in an hour. Try again later.')
  if (/relation .*feedback|could not find the table|schema cache/i.test(error.message ?? '')) {
    throw new Error('Reports aren’t set up on the server yet.')
  }
  throw new Error('Could not send it. Check your connection and try again.')
}

/**
 * Every report the signed-in account can read - all of them, for the
 * developer - newest first.
 */
export async function listFeedback(): Promise<FeedbackRow[]> {
  const { data, error } = await (
    await getSupabase()
  )
    .from('feedback')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw new Error(error.message)
  // Untyped rows, as the table holds them: the client has no schema.
  return (data ?? []) as FeedbackRow[]
}

/** How many are waiting to be read. */
export async function countNewFeedback(): Promise<number> {
  const { count, error } = await (
    await getSupabase()
  )
    .from('feedback')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'new')
  if (error) throw new Error(error.message)
  return count ?? 0
}

/** File one as done, or back as new. */
export async function markFeedback(id: number, done: boolean) {
  const { error } = await (
    await getSupabase()
  )
    .from('feedback')
    .update({ status: done ? 'done' : 'new', done_at: done ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteFeedback(id: number) {
  const { error } = await (await getSupabase()).from('feedback').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** The reply, as an email to whoever sent it. */
export function replyLink(row: FeedbackRow) {
  if (!row.sender_email) return null
  const subject = `Your Spendr ${row.kind === 'bug' ? 'bug report' : row.kind === 'idea' ? 'idea' : 'message'}`
  const quoted = row.message
    .split('\n')
    .map(l => `> ${l}`)
    .join('\n')
  return `mailto:${row.sender_email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`\n\n${quoted}`)}`
}

/**
 * The same report as an email, for a device that cannot send it from the app:
 * signed out, or with no cloud set up.
 */
export function emailLink({ kind, message }: { kind: string; message: string }, to: string) {
  const subject = `Spendr ${kind === 'bug' ? 'bug report' : kind === 'idea' ? 'idea' : 'message'} · v${APP_VERSION}`
  const body = `${String(message ?? '').trim()}\n\n${describeDevice(deviceInfo())}`
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
