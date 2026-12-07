// Temporary: types for Rail.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ComponentPropsWithoutRef, ForwardRefExoticComponent, RefAttributes } from 'react'

export declare const RAIL_TOUCH: {
  readonly touchAction: 'pan-x pan-y'
  readonly overscrollBehaviorX: 'contain'
}

declare const Rail: ForwardRefExoticComponent<ComponentPropsWithoutRef<'div'> & RefAttributes<HTMLDivElement>>
export default Rail
