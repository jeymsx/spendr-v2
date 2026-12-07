import { Navigate, NavLink, useParams } from 'react-router-dom'

import DesktopKit from '@/features/designSystem/components/DesktopComponents'
import { DS_CONTENT } from '@/features/designSystem/components/DsContent'
import { DS_GROUPS, dsPage } from '@/features/designSystem/lib/dsPages'
import { useIsDeveloper } from '@/shared/hooks/useIsDeveloper'
import Page from '@/shared/ui/desktop/Page'

/**
 * Spendr's design system on the computer: the same pages the phone shows,
 * in Settings' two-pane frame, plus the desktop kit, which only this layout
 * can draw. The developer's alone, like the bug inbox (shared/lib/developer.ts).
 */
export default function WebDesignSystem() {
  const developer = useIsDeveloper()
  const { slug } = useParams()
  // A dev server is only ever run by whoever builds the app, signed in or not.
  if (!developer && !import.meta.env.DEV) return <Navigate to="/settings" replace />
  const page = dsPage(slug)
  if (!page) return <Navigate to="/design-system/principles" replace />
  const Content = page.slug === 'desktop' ? DesktopKit : DS_CONTENT[page.slug]

  return (
    <Page title="Design system" subtitle={page.title} scrollKey={page.slug}>
      <div className="d-twopane" style={{ '--side': '240px' } as React.CSSProperties}>
        <nav className="d-twopane-side d-panel p-2" aria-label="Design system">
          {DS_GROUPS.map(g => (
            <div key={g.label} className="pb-1">
              <div className="d-menu-label">{g.label}</div>
              {g.pages.map(p => (
                <NavLink
                  key={p.slug}
                  to={`/design-system/${p.slug}`}
                  className={({ isActive }) => `d-nav-item${isActive ? ' is-active' : ''}`}
                >
                  <span className="truncate">{p.title}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="d-twopane-main min-w-0 max-w-[760px]">
          <Content />
        </div>
      </div>
    </Page>
  )
}
