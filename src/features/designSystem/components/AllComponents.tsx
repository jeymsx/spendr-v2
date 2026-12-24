import { useNavigate } from 'react-router-dom'

import { DESKTOP_COMPONENTS, PHONE_COMPONENTS } from '@/features/designSystem/lib/components'
import { dsPage } from '@/features/designSystem/lib/dsPages'
import Card from '@/shared/ui/Card'
import ListRow from '@/shared/ui/ListRow'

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
      {items.map((c, i) => (
        <ListRow
          key={c.name}
          title={c.name}
          titleLines="all"
          sub={c.page ? c.job : `${c.job}. ${c.unseen}`}
          subLines="all"
          value={c.page && <span className="text-12 font-normal">{dsPage(c.page)?.title}</span>}
          valueTone="quiet"
          onClick={c.page ? () => navigate(`/design-system/${c.page}`) : undefined}
          opens={!!c.page}
          line={i < items.length - 1}
        />
      ))}
    </Card>
  )
}
