import { beforeEach, describe, expect, it, vi } from 'vitest'

import { forgetLogged, loggedIn, notLogged, rememberLogged } from './noteLogged'

import type { ToLog } from '@/features/logging/lib/toLog/entry'
import type { NoteDoc, NoteRow } from '@/types'

const store = vi.hoisted(() => ({ note: null as unknown }))
vi.mock('@/db/db', () => ({
  UNSYNCED: 0,
  default: {
    notes: {
      get: async () => store.note,
      update: async (_id: number, patch: object) => {
        store.note = { ...(store.note as object), ...patch }
      },
    },
  },
}))

const said = (...lines: string[]) =>
  lines.map((s, i) => ({ key: `${i}.0`, line: i, said: s, amount: null }) as unknown as ToLog)
const left = (lines: string[], logged: string[]) => notLogged(said(...lines), logged).map(e => e.said)

describe('which lines are logged', () => {
  it('are the ones it was told, wherever they stand now', () => {
    expect(left(['Taho 20', 'Jeep 13 (cash)', 'lunch 145'], ['jeep 13 cash'])).toEqual(['Taho 20', 'lunch 145'])
  })

  it('stay logged when a word is put right, added or left out', () => {
    expect(left(['jeep to work 13'], ['jeep to wrok 13'])).toEqual([])
    expect(left(['jeep to work 13 cash'], ['jeep to work 13'])).toEqual([])
    expect(left(['Jeep: 13'], ['jeep 13'])).toEqual([])
  })

  it('come back with another amount, or as something else', () => {
    expect(left(['jeep 26'], ['jeep 13'])).toEqual(['jeep 26'])
    expect(left(['taho 13'], ['jeep 13'])).toEqual(['taho 13'])
  })

  it('stay logged when the amount given in the list is written in after', () => {
    expect(left(['lrt 25'], ['lrt'])).toEqual([])
  })

  it('answer for one line each', () => {
    expect(left(['jeep 13', 'jeep 13'], ['jeep 13'])).toHaveLength(1)
    expect(left(['jeep 13', 'jeep 13'], ['jeep 13', 'jeep 13'])).toEqual([])
    // The near one never takes the exact one's place.
    expect(left(['jeep hom 13', 'jeep home 13'], ['jeep home 13'])).toEqual(['jeep hom 13'])
  })
})

describe('kept on the note', () => {
  const doc: NoteDoc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'jeep 13' }] }] }
  const now = () => store.note as NoteRow
  beforeEach(() => {
    store.note = { id: 1, doc, editedAt: '2026-12-10T00:00:00.000Z', synced: 1 }
  })

  it('changes no word of it, and does not count as writing in it', async () => {
    await rememberLogged(1, ['Jeep 13', 'Lunch 145'])
    expect(loggedIn(now().doc)).toEqual(['jeep 13', 'lunch 145'])
    expect(now().doc.content).toBe(doc.content)
    expect(now()).toMatchObject({ editedAt: '2026-12-10T00:00:00.000Z', synced: 0 })
  })

  it('is taken back by Undo, down to nothing', async () => {
    await rememberLogged(1, ['Jeep 13'])
    await rememberLogged(1, ['Jeep 13', 'Lunch 145'])
    await forgetLogged(1, ['Jeep 13', 'Lunch 145'])
    expect(loggedIn(now().doc)).toEqual(['jeep 13'])
    await forgetLogged(1, ['Jeep 13'])
    expect(now().doc).toEqual(doc)
  })

  it('reads nothing from a list that is not one', () => {
    expect(loggedIn({ type: 'doc', attrs: { logged: 'jeep' } })).toEqual([])
    expect(loggedIn({ type: 'doc', attrs: { logged: [1] } })).toEqual([])
    expect(loggedIn(null)).toEqual([])
  })
})
