import AllComponents from './AllComponents'
import { Colour, Motion, Principles, Shape, Type, Words } from './Foundations'
import { DsSection, Lead, Rules, Unsettled } from './Kit'
import { Cards } from './PhoneCards'
import { Buttons, Feedback, Sheets } from './PhoneComponents'
import { Inputs } from './PhoneInputs'
import Screens from './Screens'

/*
 * Each design-system page, by slug (dsPages.ts has the order and titles).
 * The desktop kit is not here: it is imported by the computer's page alone,
 * so the phone's bundle never pulls in the desktop's primitives.
 */

function ToSettle() {
  return (
    <>
      <Lead>
        Where the app still does one thing more than one way. When one is settled, the rule moves to its page and the
        item leaves this list.
      </Lead>
      <DsSection title="Colour">
        <Unsettled
          items={[
            'Two token sets: slate-* with dark: pairs on the phone, --d-* on the computer. One set of roles for both.',
          ]}
        />
      </DsSection>
      <DsSection title="Components">
        <Unsettled
          items={[
            'The computer has its own Segmented, search box, skeletons and Dialog beside Sheet.',
            'Two overlays open together each hear Escape. Sheet keeps its own stack; the rest step aside by hand.',
          ]}
        />
      </DsSection>
      <DsSection title="Settled in December 2026" note="Each is a rule on its page now, with a check behind it">
        <Rules
          items={[
            { rule: 'Corners, opacities and scrims', why: 'By name: Shape and depth.' },
            { rule: 'One look for chosen', why: 'Segmented, Chip and RangePills, by what they are for: Inputs.' },
            { rule: 'One chevron, one drag handle, one end of a page', why: 'Cards and lists.' },
            { rule: 'Three spinner tones, down from nine', why: 'Status.' },
            {
              rule: 'Small buttons press to 0.97, wide ones to 0.98',
              why: 'About the same few pixels either way: Motion.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}

export const DS_CONTENT: Record<string, () => React.ReactElement> = {
  principles: Principles,
  colour: Colour,
  type: Type,
  shape: Shape,
  motion: Motion,
  words: Words,
  'to-settle': ToSettle,
  screens: Screens,
  components: AllComponents,
  buttons: Buttons,
  cards: Cards,
  inputs: Inputs,
  feedback: Feedback,
  sheets: Sheets,
}
