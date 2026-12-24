import { beforeEach, describe, expect, it, vi } from 'vitest'

import { forgetAnswers, readWithHelp } from './readWithHelp'

import type { SentEntry, SentLine } from './types'

const ask = vi.hoisted(() => vi.fn())
vi.mock('./askSmart', () => ({ askToRead: ask }))

const entry = (l: SentLine): SentEntry => ({
  line: l.line,
  type: 'expense',
  what: l.text.split(' ')[0],
  amount: 50,
  category: 'Food',
  account: null,
  to: null,
  date: null,
  unsure: null,
})
const sent = (...texts: string[]) => ({
  lines: texts.map((text, line) => ({ line, text })),
  categories: { expense: ['Food'], income: [] },
  accounts: ['Cash'],
  today: '2026-12-18',
})

beforeEach(() => {
  forgetAnswers()
  ask.mockReset()
  ask.mockImplementation(async ({ lines }: { lines: SentLine[] }) => ({ ok: true, entries: lines.map(entry) }))
})

describe('asking for help with lines', () => {
  it('gives each line its own answer', async () => {
    const { byText, code } = await readWithHelp(sent('ihaw 50', 'dirty ice cream 50'))
    expect(byText.get('ihaw 50')).toMatchObject([{ what: 'ihaw', category: 'Food' }])
    expect(byText.size).toBe(2)
    expect(code).toBeNull()
  })

  it('asks once for the same words', async () => {
    await readWithHelp(sent('ihaw 50'))
    const { byText } = await readWithHelp(sent('ihaw 50'))
    expect(ask).toHaveBeenCalledTimes(1)
    expect(byText.size).toBe(1)
    // With another account to choose from, the answer could be another.
    await readWithHelp({ ...sent('ihaw 50'), accounts: ['Cash', 'GCash'] })
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it('sends forty lines at a time, and stops at the first refusal', async () => {
    const many = sent(...Array.from({ length: 90 }, (_, i) => `ihaw${i} 50`))
    expect((await readWithHelp(many)).byText.size).toBe(90)
    expect(ask).toHaveBeenCalledTimes(3)
    forgetAnswers()
    ask.mockReset()
    ask.mockResolvedValue({ ok: false, code: 'limit-you' })
    expect(await readWithHelp(many)).toMatchObject({ code: 'limit-you' })
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('does not send a line that is too long, and says so', async () => {
    const { code } = await readWithHelp(sent('ihaw 50', `${'x'.repeat(220)} 50`))
    expect(ask.mock.calls[0][0].lines).toHaveLength(1)
    expect(code).toBe('too-long')
  })

  it('checks what comes back', async () => {
    ask.mockResolvedValue({ ok: true, entries: [{ ...entry({ line: 0, text: 'ihaw 50' }), amount: 9000 }] })
    expect((await readWithHelp(sent('ihaw 50'))).byText.get('ihaw 50')).toMatchObject([{ amount: null }])
  })
})
