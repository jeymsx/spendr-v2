import { lazy, Suspense, useEffect, useState } from 'react'

import { settleCards } from '@/db/balances'
import { dbReady, storageProblem } from '@/db/db'
import { holdTables } from '@/db/held'
import { useViewMode } from '@/shared/hooks/useViewMode'
import { PageTitle } from '@/shared/lib/pageTitle'
import LoadingScreen from '@/shared/ui/LoadingScreen'

import App from './phone/App'
import StorageBlocked from './StorageBlocked'

// Lazy so a phone never downloads the desktop UI, and vice versa is free
// because App is the eager default.
const loadWebApp = () => import('./desktop/WebApp')
const WebApp = lazy(loadWebApp)

/**
 * Picks which UI to mount: the existing mobile app, or the desktop one.
 *
 * This is the only integration point between the two — everything below it is
 * either untouched (the phone views: src/app/phone and the features' components)
 * or entirely new (src/app/desktop and the features' components/desktop). Both trees sit inside the same providers, so contexts, Dexie and
 * sync are shared rather than duplicated.
 */
export default function Shell() {
  const mode = useViewMode()
  // A browser that will not keep data gets told so, not a spinner for good (db/db.ts storageProblem).
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    dbReady.then(() => {
      if (storageProblem) setBlocked(true)
      else settleCards().catch(err => console.error('[Balances] could not settle the cards:', err))
    })
  }, [])

  /* The first screen waits, behind the splash, until the ledger is in hand:
     it is then drawn once, whole, instead of as a skeleton that the real page
     pushes out of the way a moment later (db/held.ts). */
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true
    holdTables().then(() => live && setReady(true))
    return () => {
      live = false
    }
  }, [])
  // Fetched while the ledger is read, not after it.
  useEffect(() => {
    if (mode === 'desktop') loadWebApp().catch(() => {}) // the lazy one below asks again, and reports it
  }, [mode])

  // Marks the document so index.css can restyle the shared sheets as centred
  // modals on desktop. Doing it in CSS rather than in each component keeps one
  // implementation of every sheet — the alternative was a desktop copy of
  // fifteen of them.
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('web', mode === 'desktop')
    return () => root.classList.remove('web')
  }, [mode])

  if (blocked) return <StorageBlocked />
  if (!ready) return <LoadingScreen booting />

  // The browser tab names the page, in either layout (shared/lib/pageTitle.ts).
  if (mode === 'desktop') {
    return (
      <>
        <PageTitle />
        <Suspense fallback={<LoadingScreen booting />}>
          <WebApp />
        </Suspense>
      </>
    )
  }
  return (
    <>
      <PageTitle />
      <App />
    </>
  )
}
