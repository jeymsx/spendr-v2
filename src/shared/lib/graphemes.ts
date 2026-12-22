/**
 * A string as the characters a person sees. Splitting by code unit cuts an
 * emoji in half and draws "�"; this keeps a skin-toned or joined one whole.
 */
export const graphemes = (s: string): string[] =>
  typeof Intl !== 'undefined' && Intl.Segmenter
    ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), x => x.segment)
    : Array.from(s)
