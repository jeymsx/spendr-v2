/**
 * The part of papaparse this app uses. The package ships no types and
 * @types/papaparse is not installed, so the importer (csv.ts) and its tests
 * declare what they call: parse, over a string, with or without a header row.
 */
declare module 'papaparse' {
  interface ParseConfig {
    header?: boolean
    skipEmptyLines?: boolean | 'greedy'
    dynamicTyping?: boolean
  }

  interface ParseError {
    type: string
    code: string
    message: string
    row?: number
  }

  interface ParseMeta {
    delimiter: string
    linebreak: string
    aborted: boolean
    truncated: boolean
    /** The header row's names; only when `header` is on. */
    fields?: string[]
  }

  interface ParseResult<T> {
    data: T[]
    errors: ParseError[]
    meta: ParseMeta
  }

  const Papa: {
    /** With `header`, each row is an object keyed by column; without, an array of cells. */
    parse<T = unknown>(input: string, config?: ParseConfig): ParseResult<T>
  }
  export default Papa
}
