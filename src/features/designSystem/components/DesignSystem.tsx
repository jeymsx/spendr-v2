import { Navigate, useNavigate, useParams } from 'react-router-dom'

import { DS_GROUPS, dsPage } from '@/features/designSystem/lib/dsPages'
import { SettingsRow } from '@/features/settings/components/Shared'
import { RowDivider, SectionCard, SectionHeader } from '@/features/settings/components/Shared'
import SubPage from '@/shared/components/SubPage'
import { useIsDeveloper } from '@/shared/hooks/useIsDeveloper'
import EmptyState from '@/shared/ui/EmptyState'
import RowChevron from '@/shared/ui/RowChevron'

import { DS_CONTENT } from './DsContent'

/**
 * Spendr's design system, on the phone: the contents at /design-system, a
 * page at /design-system/<slug>.
 *
 * The developer's alone (shared/lib/developer.ts), like the bug inbox: it is a tool
 * for building the app, not part of using it. Anyone else is sent to
 * Settings. The computer has its own frame for the same pages
 * (features/designSystem/components/desktop/WebDesignSystem.tsx).
 */
export default function DesignSystem() {
  const developer = useIsDeveloper()
  const { slug } = useParams()
  const navigate = useNavigate()
  // A dev server is only ever run by whoever builds the app, signed in or not.
  if (!developer && !import.meta.env.DEV) return <Navigate to="/settings" replace />

  if (slug) {
    const page = dsPage(slug)
    if (!page) return <Navigate to="/design-system" replace />
    const Content = DS_CONTENT[slug]
    return (
      <SubPage title={page.title}>
        <div className="mt-2">
          {page.desktopOnly || !Content ? (
            <EmptyState
              art="phone"
              title="Open this on a computer"
              body="These are the computer’s own components; their styles load only there."
            />
          ) : (
            <Content />
          )}
        </div>
      </SubPage>
    )
  }

  return (
    <SubPage title="Design system">
      <div className="mt-2">
        {DS_GROUPS.map(g => (
          <div key={g.label} className="mb-8">
            <SectionHeader>{g.label}</SectionHeader>
            <SectionCard>
              {g.pages.map((p, i) => (
                <div key={p.slug}>
                  {i > 0 && <RowDivider />}
                  <SettingsRow
                    label={p.title}
                    sublabel={p.blurb}
                    right={<RowChevron />}
                    onTap={() => navigate(`/design-system/${p.slug}`)}
                  />
                </div>
              ))}
            </SectionCard>
          </div>
        ))}
      </div>
    </SubPage>
  )
}
