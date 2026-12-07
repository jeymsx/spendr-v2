import { createContext, useContext } from 'react'

/**
 * The command palette's context, in a module of its own (CommandPalette.tsx
 * has the provider), for the reason addFlowContext.ts gives: beside the
 * components it could not be Fast Refreshed, and an edit made a second one.
 */
export const PaletteContext = createContext({ openPalette: (_q: string = '') => {} })
export const usePalette = () => useContext(PaletteContext)
