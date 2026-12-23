/**
 * What can repeat, in the order the + offers it, and the form each opens.
 *
 * It is asked before the form, not in it. Three tabs sat on top of the big
 * amount and fought it for the eye, and changing one emptied half the fields
 * under it: the answer decides the whole form, so it comes first.
 */
export const NEW_RECURRING = [
  { type: 'expense', label: 'Bill', path: '/recurring/new', way: 'out', colour: 'text-red-500 dark:text-red-400' },
  {
    type: 'inflow',
    label: 'Income',
    path: '/recurring/new?type=income',
    way: 'in',
    colour: 'text-emerald-600 dark:text-emerald-400',
  },
  { type: 'transfer', label: 'Transfer', path: '/recurring/new?type=transfer', way: 'across', colour: 'text-primary' },
] as const
