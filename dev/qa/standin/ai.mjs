// spendr-ai for the stand-in: the real function (supabase/functions/spendr-ai),
// with a pretend Cloudflare behind it. So a check goes the whole way - the
// app's request, the function's own rules, its reply - and only the model is
// made up. Node 22.18 or later runs the function's TypeScript as it is.
//
// The pretend model is a plain reader with a short word list. What a check
// needs it to do is set beforehand:
//
//   POST /__ai {"heard": "grab 250, kape 180, gcash"}   what a recording says
//   POST /__ai {"stop": "limit-all"}                    off | limit-you | limit-all | failed | signed-out
//   POST /__ai {"delay": 1500}                          how long it takes
//   POST /__ai {"lie": true}                            invents amounts, names and entries
//   POST /__ai {"question": {"do": "left"}}           what a question to Ask Spendr is about
//   POST /__ai {"advice": {"say": "Wait."}}             what its advice says; {{id}} is that total's figure
//   GET  /__ai                                          how many times it was asked, and with what
//   POST /__reset                                       forgets all of it
import { createHandler } from '../../../supabase/functions/spendr-ai/index.ts'

const fresh = () => ({
  heard: 'grab 250, kape 180, gcash',
  question: /** @type {object} */ ({ do: 'lost' }),
  advice: /** @type {any} */ ({ say: 'Wait until payday, then decide.', used: ['left'], do: [] }),
  stop: /** @type {string|null} */ (null),
  delay: 0,
  lie: false,
  used: 0,
  /** @type {Array<{path: string, body: any}>} */
  asked: [],
})
let ai = fresh()
export const resetAi = () => {
  ai = fresh()
}

/** @param {any} [change] */
export function aiState(change) {
  if (change) Object.assign(ai, change)
  return {
    ...ai,
    asked: ai.asked.map(a => ({
      ...a,
      body: { ...a.body, audio: a.body.audio && `${a.body.audio.length} characters` },
    })),
  }
}

/** @type {Array<[RegExp, string]>} */
const KINDS = [
  [/grab|angkas|jeep|taxi|bus|fare|pamasahe|gas|toll|lrt|mrt/i, 'Transpo'],
  [/kape|coffee|lunch|dinner|food|jollibee|merienda|ulam|snack|cafe|mercato/i, 'Food'],
  [/bill|rent|load|wifi|kuryente|tubig/i, 'Bills'],
  [/shirt|shoes|shopee|lazada|pasalubong/i, 'Shopping'],
]

const words = (/** @type {string} */ s) => s.toLowerCase().match(/[a-z0-9]+/g) ?? []

/** @param {{lines: Array<{line: number, text: string}>, categories: {expense: string[], income: string[]}, accounts: string[]}} input */
function read({ lines, categories, accounts }) {
  if (ai.lie) {
    return lines.flatMap(l => [
      {
        line: l.line,
        type: 'expense',
        what: 'Casino chips',
        amount: 98765,
        category: 'Gambling',
        account: 'Swiss Bank',
      },
      { line: l.line + 900, type: 'income', what: 'free money', amount: 1000000 },
    ])
  }
  return lines.flatMap(({ line, text }) => {
    const said = words(text)
    // Every word of the account's name that the line has, or has the start of.
    const account =
      accounts
        .map(name => ({
          name,
          hits: words(name).filter(w => said.some(s => s.length > 2 && (w.startsWith(s) || s.startsWith(w)))).length,
        }))
        .filter(a => a.hits)
        .sort((a, b) => b.hits - a.hits)[0]?.name ?? null
    const parts = text.split(/,(?!\d)| tapos | then | and | at /i).filter(p => /\d/.test(p))
    return (parts.length ? parts : [text]).map(part => {
      const [, n, k] = /(\d[\d,]*(?:\.\d+)?)\s*(k)?\b(?!.*\d)/i.exec(part) ?? []
      const kind = KINDS.find(([re]) => re.test(part))?.[1] ?? null
      return {
        line,
        type: 'expense',
        what: part
          .replace(/\(.*?\)/g, ' ')
          .replace(n ?? '', ' ')
          .replace(/[^\p{L}\d' ]/gu, ' ')
          .replace(/\s+/g, ' ')
          .trim(),
        amount: n ? Number(n.replaceAll(',', '')) * (k ? 1000 : 1) : null,
        category: kind && categories.expense.includes(kind) ? kind : null,
        account,
        to: null,
        date: null,
        unsure: n ? null : 'no amount',
      }
    })
  })
}

/** What it was told to say, with the figures it was sent: the first number of a total. @param {{facts: Array<{id: string, value: string}>}} sent */
const advise = ({ facts }) => ({
  ...ai.advice,
  say: String(ai.advice.say).replace(/\{\{(.+?)\}\}/g, (all, id) => {
    const value = facts.find(f => f.id === id)?.value ?? all
    return /^\S*\d\S*(?: months?| days?)?/.exec(value)?.[0].replace(/,$/, '') ?? value
  }),
})

/** Supabase and Cloudflare, as the function sees them. @type {any} */
const pretend = async (/** @type {string} */ url, /** @type {any} */ init) => {
  const body = init?.body ? JSON.parse(init.body) : null
  if (url.endsWith('/auth/v1/user')) {
    return ai.stop === 'signed-out' ? Response.json({}, { status: 401 }) : Response.json({ id: 'u1' })
  }
  if (url.endsWith('/rpc/count_ai_use')) {
    const over = ai.stop === 'limit-you' || ai.used >= body.p_limit
    if (!over) ai.used++
    return Response.json(over)
  }
  ai.asked.push({ path: url.slice(url.indexOf('/ai/')), body })
  if (ai.delay) await new Promise(r => setTimeout(r, ai.delay))
  if (ai.stop === 'limit-all') return Response.json({ errors: [{ code: 3036 }] }, { status: 429 })
  if (ai.stop === 'failed') return Response.json({ errors: [{ code: 5000 }] }, { status: 500 })
  if (url.includes('whisper')) return Response.json({ result: { text: ai.heard }, success: true })
  const sent = JSON.parse(body.messages[1].content)
  const said = 'facts' in sent ? advise(sent) : 'text' in sent ? ai.question : { entries: read(sent) }
  return Response.json({ choices: [{ message: { content: JSON.stringify(said) } }] })
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {any} body
 * @returns {Promise<{status: number, body: any, headers: Record<string, string>}>}
 */
export async function answerAi(req, body) {
  const origin = String(req.headers.origin ?? '')
  const handler = createHandler(
    {
      SUPABASE_URL: 'http://standin',
      SUPABASE_ANON_KEY: 'anon',
      SUPABASE_SERVICE_ROLE_KEY: 'service',
      CLOUDFLARE_ACCOUNT_ID: 'standin',
      CLOUDFLARE_AI_TOKEN: ai.stop === 'off' ? '' : 'standin',
      // Whichever port the dev server is on.
      APP_ORIGINS: /^http:\/\/localhost:\d+$/.test(origin) ? origin : '',
    },
    pretend,
  )
  const res = await handler(
    new Request('http://standin/functions/v1/spendr-ai', {
      method: 'POST',
      headers: { origin, authorization: String(req.headers.authorization ?? '') },
      body: typeof body === 'string' ? body : JSON.stringify(body ?? null),
    }),
  )
  return { status: res.status, body: await res.json().catch(() => null), headers: Object.fromEntries(res.headers) }
}
