import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import db from '@/db/db'

import { BACKUP_META_KEYS, BACKUP_TABLES, isBackedUpSetting } from './backup'

/**
 * Nothing left out of a backup by being forgotten.
 *
 * Goals and badges once were: each came with a new table, and nobody added it
 * to the backup. So a table, or a setting, that is in neither list here fails
 * this file until someone says which it is.
 */

/** Tables a file leaves out, and why. */
const NOT_BACKED_UP: Record<string, string> = {
  balances: 'worked out from the accounts and their transactions',
  meta: 'only the settings in BACKUP_META_KEYS; the rest is about this device',
  notifications: 'worked out afresh from the restored ledger',
}

/** Settings a file leaves out, and why. */
const DEVICE_ONLY: Record<string, string> = {
  achievementsPrimedFor: 'set again by the next look at achievements',
  activeDays: 'worked out from the ledger',
  askAdvice: 'the last answer, kept for the day',
  budgetTrackFrom: 'worked out from the budgets',
  deletedTxIds: "another device's queued deletions",
  fxRates: 'fetched again',
  gettingStarted: 'the first steps on this device',
  lastBackup: 'when this device last saved one',
  lastSync: "this device's sync",
  ledgerRecheck035: "this device's sync",
  notificationsLookedAt: 'what this device has shown',
  onboarded: 'set by the restore itself',
  paySaidOn: 'what this device has shown',
  pendingDeletes: "another device's queued deletions",
  seeded: "this device's setup",
  smartLogging: 'lets something leave the phone, so only a person turns it on',
  syncWatermark: "this device's sync",
  syncedNormalized: "this device's setup",
  syncedWith: "this device's sync",
  weekSummary: 'worked out from the ledger',
  whatsNewSeen: 'what this device has shown',
  whatsNewSince: 'what this device has shown',
  yearWrappedSeen: 'what this device has shown',
}

/** Every source file but the tests. */
const sources = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter(f => /\.tsx?$/.test(f) && !/\.test\./.test(f))
  .map(f => readFileSync(join('src', f), 'utf8'))

/** The settings the app writes, by the name they are kept under. */
function settingsWritten() {
  const constants = new Map<string, Set<string>>()
  for (const text of sources)
    for (const [, name, value] of text.matchAll(/const ([A-Z][A-Z_]*) = '([\w-]+)'/g))
      constants.set(name, (constants.get(name) ?? new Set()).add(value))
  const written = new Set<string>()
  const unknown = new Set<string>()
  for (const text of sources)
    for (const [, literal, name] of text.matchAll(/meta\.put\(\{\s*key: (?:'([\w-]+)'|([A-Z][A-Z_]*)\b)/g)) {
      if (literal) {
        written.add(literal)
        continue
      }
      // A constant of its own file first: several files have a KEY.
      const own = new RegExp(`const ${name} = '([\\w-]+)'`).exec(text)?.[1]
      const values = own ? [own] : [...(constants.get(name) ?? [])]
      const [value] = values
      if (values.length === 1) written.add(value)
      else if (name !== 'FLOOR_KEY') unknown.add(name) // forecastFloor, under a second name
    }
  return { written, unknown }
}

describe('what a backup covers', () => {
  it('has every table, or a reason not to', () => {
    const tables = db.tables.map(t => t.name)
    expect(tables.length).toBeGreaterThan(10)
    expect(tables.filter(t => !BACKUP_TABLES.includes(t) && !(t in NOT_BACKED_UP))).toEqual([])
    expect(BACKUP_TABLES.filter(t => !tables.includes(t))).toEqual([])
  })

  it('has every setting, or a reason not to', () => {
    const { written, unknown } = settingsWritten()
    expect([...unknown]).toEqual([])
    expect(written.size).toBeGreaterThan(20)
    expect([...written].filter(k => !isBackedUpSetting(k) && !(k in DEVICE_ONLY))).toEqual([])
    expect(BACKUP_META_KEYS.filter(k => k in DEVICE_ONLY)).toEqual([])
  })

  it("keeps what was done about a month's leftovers, and nothing that only looks like it", () => {
    expect(isBackedUpSetting('swept-2026-11')).toBe(true)
    expect(isBackedUpSetting('swept-everything')).toBe(false)
    expect(isBackedUpSetting(undefined)).toBe(false)
  })
})
