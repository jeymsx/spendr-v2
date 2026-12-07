/**
 * Opening a transaction to edit it.
 *
 * On the phone that is a page of its own, /transactions/:id/edit, the full
 * form. On the desktop it opens over the page you were on, as adding one
 * does (src/app/desktop/AddFlow.tsx), so the account or the list you were reading
 * stays where it was behind it. The desktop says so by registering a
 * handler; with none registered - the phone - this navigates, exactly as
 * every caller did before.
 */

let handler: ((id: number) => void) | null = null

/**
 * The desktop's way of opening the form. Returns the function that takes it
 * away again.
 */
export function handleEditTransaction(open: (id: number) => void) {
  handler = open
  return () => {
    if (handler === open) handler = null
  }
}

/**
 * Opens `tx` to edit. `close` is called first when it opens in place, for a
 * sheet showing the transaction to get out of the way - on the phone the
 * page change does that.
 */
export function editTransaction(navigate: (to: string) => void, tx: { id?: number }, close?: () => void) {
  if (tx?.id == null) return
  if (handler) {
    close?.()
    handler(tx.id)
    return
  }
  navigate(`/transactions/${tx.id}/edit`)
}
