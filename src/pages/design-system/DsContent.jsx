import { Colour, Motion, Principles, Shape, Type, Words } from './Foundations'
import { Buttons, Cards, Feedback, Inputs, Sheets } from './PhoneComponents'
import { DsSection, Lead, Rules, Unsettled } from './kit'

/*
 * Each design-system page, by slug (dsPages.js has the order and titles).
 * The desktop kit is not here: it is imported by the computer's page alone,
 * so the phone's bundle never pulls in the desktop's primitives.
 */

function ToSettle() {
  return (
    <>
      <Lead>
        Found by the December 2026 polish pass. Each item is somewhere the app does one thing more than one way.
        When one is settled, the rule moves to its page and the item leaves this list.
      </Lead>
      <DsSection title="Motion">
        <Unsettled items={[
          'Press: eight scales in use. Proposed: 0.97 buttons and chips, 0.985 cards, 0.9 icon chips; text links dim.',
          'Durations: seventeen values from 75 to 700ms. Proposed: named presets, each with one use.',
          'Easing: six curves hand-typed beside the three in ui/motion.js; only three files import the shared ones.',
        ]} />
      </DsSection>
      <DsSection title="Colour and shape">
        <Unsettled items={[
          'Two token sets (slate-* with dark: pairs, and --d-*). Proposed: one set of role tokens for both.',
          'Four scrims, two disabled opacities (40% and 50%), focus rings that differ between layouts.',
          'Radii: 18px Card default against a 24px house rule, with 8, 9, 20, 22, 26, 28 and 30px elsewhere.',
        ]} />
      </DsSection>
      <DsSection title="Components">
        <Unsettled items={[
          'Five switches, two segmented controls plus the computer’s, two search fields, two skeletons, two buttons.',
          'Dialog beside Sheet. Three selected-chip styles. A text tick and an SVG tick.',
        ]} />
      </DsSection>
      <DsSection title="Proposed rules">
        <Rules items={[
          { rule: 'Hover changes colour, never position', why: 'Borrowed from arkitektr: hover brightens.' },
          { rule: 'Bars fill by revealing, never by width', why: 'Animating width relays out every frame; a reveal does not.' },
          { rule: 'A theme change happens in one frame', why: 'Elements fading at their own speeds leave a mix of light and dark.' },
        ]} />
      </DsSection>
    </>
  )
}

/** @type {Record<string, () => import('react').ReactElement>} */
export const DS_CONTENT = {
  principles: Principles,
  colour: Colour,
  type: Type,
  shape: Shape,
  motion: Motion,
  words: Words,
  'to-settle': ToSettle,
  buttons: Buttons,
  cards: Cards,
  inputs: Inputs,
  feedback: Feedback,
  sheets: Sheets,
}
