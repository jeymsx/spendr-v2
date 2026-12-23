export type ChipSize = 'xs' | 'sm' | 'md'

/* Drawn smaller than a thumb, touched at 44: the hit area reaches above and
   below, and 4px to each side, so neighbours 8px apart meet and never
   overlap. */
const SIZE: Record<ChipSize, string> = {
  xs: 'h-7 px-3 text-12 [--hit-y:-8px]',
  sm: 'h-8 px-3.5 text-12 [--hit-y:-6px]',
  md: 'h-9 px-4 text-13 [--hit-y:-4px]',
}

/**
 * How a chip looks, for the odd one that has to draw its own element. Reach
 * for <Chip> first (ui/Chip.tsx), where the reasons are.
 */
export function chipLook(on: boolean, size: ChipSize = 'md'): string {
  return [
    'relative hit-slop [--hit-x:-4px] shrink-0 inline-flex items-center justify-center gap-1.5',
    'rounded-full border font-semibold whitespace-nowrap press press-chip',
    SIZE[size],
    on
      ? 'bg-primary border-primary text-on-primary'
      : 'bg-white dark:bg-white/[0.05] border-slate-200/80 dark:border-white/[0.09] text-slate-600 dark:text-slate-300',
  ].join(' ')
}
