import { useNavigate } from 'react-router-dom'

import { DESKTOP_COMPONENTS, PHONE_COMPONENTS } from '@/features/designSystem/lib/components'
import { dsPage } from '@/features/designSystem/lib/dsPages'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import RowChevron from '@/shared/ui/RowChevron'

import { DsSection, Lead } from './Kit'

import type { ComponentEntry } from '@/features/designSystem/lib/components'

/** Every shared component by name, what it is for, and the page that draws it. */
export default function AllComponents() {
  return (
    <>
      <Lead>
        Look here before building one. A component added to the code without a line here fails the tests, and so does
        one its page does not draw.
      </Lead>
      <DsSection title="Everywhere" note={`${PHONE_COMPONENTS.length} in shared/ui`}>
        <List items={PHONE_COMPONENTS} />
      </DsSection>
      <DsSection title="Computer only" note={`${DESKTOP_COMPONENTS.length} in shared/ui/desktop`}>
        <List items={DESKTOP_COMPONENTS} />
      </DsSection>
    </>
  )
}

function List({ items }: { items: ComponentEntry[] }) {
  const navigate = useNavigate()
  return (
    <Card clip>
      {items.map((c, i) => {
        const words = (
          <span className="flex-1 min-w-0">
            <span className="block text-14 font-semibold text-slate-800 dark:text-white">{c.name}</span>
            <span className="block text-12 text-slate-500 dark:text-slate-400">{c.job}</span>
          </span>
        )
        return (
          <div key={c.name}>
            {i > 0 && <Divider inset="row" />}
            {c.page ? (
              <button
                type="button"
                onClick={() => navigate(`/design-system/${c.page}`)}
                className="row-press w-full flex items-center gap-3 px-4 py-3 text-left"
              >
                {words}
                <span className="shrink-0 text-12 text-slate-500 dark:text-slate-400">{dsPage(c.page)?.title}</span>
                <RowChevron />
              </button>
            ) : (
              <div className="flex items-center gap-3 px-4 py-3">
                {words}
                <span className="shrink-0 max-w-[45%] text-right text-12 text-slate-500 dark:text-slate-400">
                  {c.unseen}
                </span>
              </div>
            )}
          </div>
        )
      })}
    </Card>
  )
}
