/** A count with its word: "1 account", "1,204 accounts". `many` for the words that do not just take an s. */
export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString('en-PH')} ${n === 1 ? one : many}`
