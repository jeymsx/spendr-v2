/**
 * Every shared component there is, and what each is for: the design system's
 * "All components" page, and the list components.test.ts holds the code to.
 *
 * A file added to shared/ui or shared/ui/desktop without a line here fails
 * the tests, and so does a line whose page does not draw it. That is the
 * point: a component nobody can find is a component somebody writes again.
 *
 * `page` is the design-system page that draws it. One with nothing of its own
 * to look at says why instead, in `unseen`.
 */
export interface ComponentEntry {
  /** The file, and the component's name. */
  name: string
  job: string
  page?: string
  unseen?: string
}

export const PHONE_COMPONENTS: ComponentEntry[] = [
  { name: 'ActionList', job: 'Archive and delete, at the end of a page about one thing', page: 'cards' },
  { name: 'AmountHero', job: 'The one big figure a page is about', page: 'cards' },
  { name: 'AmountInput', job: 'The one big figure a form is about', page: 'inputs' },
  { name: 'Button', job: 'Words you press', page: 'buttons' },
  { name: 'Card', job: 'What everything on a page sits on', page: 'cards' },
  { name: 'Chip', job: 'A filter or a choice among many, on or off', page: 'inputs' },
  { name: 'Collapsible', job: 'A row that opens to show more', page: 'cards' },
  { name: 'Count', job: 'A number on a corner', page: 'cards' },
  { name: 'DateField', job: 'A day, in a form', page: 'inputs' },
  { name: 'DateInput', job: 'The date picker itself, under DateField', unseen: 'Drawn by DateField' },
  { name: 'DetailRow', job: 'A label and its value', page: 'cards' },
  { name: 'Divider', job: 'The hairline between rows', page: 'cards' },
  { name: 'DragHandle', job: 'What you hold to move a row', page: 'cards' },
  { name: 'EmptyState', job: 'Nothing here yet, and what to do next', page: 'feedback' },
  { name: 'Field', job: 'A line of text', page: 'inputs' },
  { name: 'IconButton', job: 'An icon you press', page: 'buttons' },
  { name: 'InfiniteList', job: 'More rows as you reach the end', unseen: 'It is the rows it loads' },
  { name: 'InfoButton', job: 'What a heading means, when it needs saying', page: 'cards' },
  { name: 'ListRow', job: 'One thing in a list', page: 'cards' },
  { name: 'LoadingScreen', job: 'Waiting for a whole screen, or part of one', page: 'feedback' },
  { name: 'Menu', job: 'A few actions, out of the button', page: 'sheets' },
  { name: 'MiddleTruncate', job: 'A long name, cut in its middle', page: 'cards' },
  { name: 'MoneyField', job: 'An amount beside other fields', page: 'inputs' },
  { name: 'MonthCalendar', job: 'A month of days', page: 'sheets' },
  { name: 'PickSelect', job: 'One from a short list, in a row', page: 'inputs' },
  { name: 'PinnedTop', job: 'Keeps a page’s search and filters in reach', unseen: 'It is what it pins' },
  { name: 'Presence', job: 'Rows arriving and leaving a list', unseen: 'It is only movement' },
  { name: 'ProgressBar', job: 'How far along', page: 'feedback' },
  { name: 'Rail', job: 'A row that scrolls sideways', page: 'inputs' },
  { name: 'RangeCalendar', job: 'A stretch of days', page: 'sheets' },
  { name: 'RangePills', job: '7D, 1M, 3M: how far back a chart looks', page: 'inputs' },
  { name: 'RollingNumber', job: 'A figure that counts to its new value', page: 'feedback' },
  { name: 'RowChevron', job: 'This row opens something', page: 'cards' },
  { name: 'RowWords', job: 'A row’s words, for the head of a folding card', page: 'cards' },
  { name: 'SearchField', job: 'Search', page: 'inputs' },
  { name: 'SectionHeading', job: 'Names a part of a page', page: 'cards' },
  { name: 'SectionLabel', job: 'Names a field or a card', page: 'cards' },
  { name: 'Segmented', job: 'Two to four views of one thing', page: 'inputs' },
  { name: 'Sheet', job: 'Something to read, fill in or search', page: 'sheets' },
  { name: 'SheetList', job: 'A sheet’s rows, straight on the sheet', page: 'sheets' },
  { name: 'Skeleton', job: 'The shape of what is coming', page: 'feedback' },
  { name: 'Spinner', job: 'Busy, beside words', page: 'feedback' },
  { name: 'StatTrio', job: 'Two or three figures side by side', page: 'cards' },
  { name: 'StepBar', job: 'How far through a few steps', page: 'feedback' },
  { name: 'SwatchRail', job: 'Picks a colour', page: 'inputs' },
  { name: 'SwipeRow', job: 'A row that swipes to delete', page: 'cards' },
  { name: 'Switch', job: 'On or off, at once', page: 'inputs' },
  { name: 'SteadyLabel', job: 'Words that change on a button that does not', page: 'buttons' },
  { name: 'Tag', job: 'A word about the thing beside it', page: 'cards' },
  { name: 'TextButton', job: 'Words you press, with no box', page: 'buttons' },
]

export const DESKTOP_COMPONENTS: ComponentEntry[] = [
  { name: 'Button', job: 'Words or an icon you press', page: 'desktop' },
  { name: 'Charts', job: 'Lines, bars and rings', page: 'desktop' },
  { name: 'Controls', job: 'Segmented, tabs and the search box', page: 'desktop' },
  { name: 'DataTable', job: 'Rows to compare, sort and select', page: 'desktop' },
  { name: 'DatePanel', job: 'A month to pick a day from, in a popover', page: 'desktop' },
  { name: 'Dialog', job: 'One question before something is done', page: 'desktop' },
  { name: 'Display', job: 'Stat, money, progress and empty', page: 'desktop' },
  { name: 'Drawer', job: 'One thing from the page, beside the page', page: 'desktop' },
  { name: 'Feather', job: 'Soft ends on a row that scrolls', page: 'desktop' },
  { name: 'Icons', job: 'The computer’s line icons', page: 'desktop' },
  { name: 'Page', job: 'A page’s title, actions and gutters', unseen: 'It frames these pages' },
  { name: 'Panel', job: 'What everything on a page sits on', page: 'desktop' },
  { name: 'Popover', job: 'A menu, or a small panel, from a button', page: 'desktop' },
  { name: 'Sankey', job: 'Money in, and where it went', page: 'desktop' },
  { name: 'Skeletons', job: 'The shape of what is coming', page: 'desktop' },
]

export const COMPONENTS = [...PHONE_COMPONENTS, ...DESKTOP_COMPONENTS]
