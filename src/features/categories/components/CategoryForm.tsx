import { useState, useEffect, useMemo } from 'react'

import db from '@/db/db'
import { limitChange, monthKey, rollsOver, startForLimit } from '@/features/budget/lib/rollover'
import {
  categoryUsage,
  usageWords,
  saveCategoryEdit,
  reassignAndDeleteCategory,
} from '@/features/categories/lib/categoryRefs'
import { CAT_COLORS, DEFAULT_CAT_NAMES, EMOJI_OPTIONS } from '@/features/settings/components/Shared'
import { IconWarning, IconCheck } from '@/shared/components/Icons'
import { fmt, baseSymbol, zeroAmount } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler, numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { nameKey, stripInvisible } from '@/shared/lib/nameKey'
import { DEFAULT_ACCENT } from '@/shared/lib/tones'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Field from '@/shared/ui/Field'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'
import SwatchRail from '@/shared/ui/SwatchRail'
import { deleteCategoryRemote } from '@/sync/sync'

import CategoryGlyph, { presetCategoryIcon as CATEGORY_ICON_BY_NAME } from './CategoryGlyph'

import type { CategoryUsage } from '@/features/categories/lib/categoryRefs'
import type { Category } from '@/types'

// ── Category form sheet ────────────────────────────────────────────────────────

export interface CategoryFormSheetProps {
  open: boolean
  onClose: () => void
  /** The one being edited; none for a new one. */
  category?: Category | null
  defaultType?: string
  allCategories: Category[]
  /** Open straight on deleting it. */
  startAtDelete?: boolean
  zIndex?: number
}

export function CategoryFormSheet({
  open,
  onClose,
  category,
  defaultType,
  allCategories,
  startAtDelete,
  zIndex = 100,
}: CategoryFormSheetProps) {
  const { showToast } = useToast()
  const [saving, setSaving] = useState(false)
  const [mode, setMode] = useState<'form' | 'confirm-delete' | 'reassign'>('form')
  // What still uses this category, by kind: transactions, bills, templates, debts.
  const [usage, setUsage] = useState<CategoryUsage>({ transactions: 0, bills: 0, templates: 0, debts: 0, total: 0 })
  const [reassignTarget, setReassignTarget] = useState<Category | null>(null)

  const [name, setName] = useState('')
  const [type, setType] = useState('expense')
  const [icon, setIcon] = useState('📦')
  const [color, setColor] = useState(CAT_COLORS[0])
  const [budget, setBudget] = useState('0')
  // false, or why the name will not do: 'required', or 'taken' by another category of the same type.
  const [nameError, setNameError] = useState<false | 'required' | 'taken'>(false)

  const isEdit = !!category?.id
  const isDefault = isEdit && DEFAULT_CAT_NAMES.has(category!.name)

  /* Never one with the same name as the one going. Everything here is joined
     BY NAME: moving a category's transactions to a twin of it moves them
     nowhere, and the cloud used to delete a category by name, so removing
     the copy removed the real one - budget and all - on every device. A
     twin made before the form refused them is still in the list, and is the
     one thing the list must not offer. */
  const reassignOptions = useMemo(() => {
    const own = nameKey(category?.name)
    return allCategories.filter(
      c => c.type === (category?.type ?? type) && c.id !== category?.id && nameKey(c.name) !== own,
    )
  }, [allCategories, category, type])

  /* Another category of the same type under exactly this name. Rows point at
     a name, so while one is left, deleting this one orphans nothing: there is
     nothing to reassign, and asking would only invite moving the survivor's
     transactions to somewhere else. (A name differing in case is not this:
     "Food" rows do not belong to "food".) */
  const hasTwin =
    isEdit &&
    allCategories.some(
      c =>
        c.id !== category!.id && c.name === category!.name && (c.type ?? 'expense') === (category!.type ?? 'expense'),
    )

  useEffect(() => {
    if (!open) return
    // Hydrate-on-open. The sheet renders null when closed but stays
    // mounted through its own exit animation, so the parent can neither
    // unmount nor re-key it to reset these fields for the next record.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaving(false)
    setNameError(false)
    setReassignTarget(null)

    if (category?.id) {
      setName(category.name)
      setType(category.type ?? 'expense')
      setIcon(category.icon ?? '📦')
      setColor(category.color ?? CAT_COLORS[0])
      setBudget(numToMoneyStr(category.budget ?? 0))
      if (startAtDelete) runDeleteCheck()
      else setMode('form')
    } else {
      setName('')
      setType(defaultType ?? 'expense')
      setIcon('📦')
      setColor(CAT_COLORS[Math.floor(Math.random() * CAT_COLORS.length)])
      setBudget('0')
      setMode('form')
    }
    // Hydrates the form when the sheet opens. Listing every field would
    // re-run the effect that SETS them and clobber edits in progress;
    // `open` plus the record id is what actually means "something else is
    // being edited now".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, category?.id, startAtDelete])

  /**
   * Shut the sheet, and put the button back.
   *
   * This existed in every sheet once - a local helper that ran an exit
   * animation before telling the parent - and was deleted from all of them
   * when Sheet took that job over. The three CALLS here were left behind, and
   * `close` is a window global, so nothing complained: the calls resolved to
   * window.close(), which on a page a script did not open is a silent no-op.
   *
   * The category saved, the sheet stayed put, and the button said "Saving…"
   * for ever - because `saving` is only reset when the sheet OPENS, and it
   * never got the chance to close and reopen.
   */
  function close() {
    setSaving(false)
    onClose()
  }

  /* Everything that names the category, not just its transactions: a bill
     with none left behind it would be deleted outright and go on posting
     under a name nothing has any more. */
  async function runDeleteCheck() {
    if (hasTwin) {
      setUsage({ transactions: 0, bills: 0, templates: 0, debts: 0, total: 0 })
      setMode('confirm-delete')
      return
    }
    const found = await categoryUsage(category!.name)
    setUsage(found)
    setMode(found.total > 0 ? 'reassign' : 'confirm-delete')
  }

  async function handleSave() {
    // Without the characters you cannot see: "Fo" + a zero-width space + "od" prints as Food.
    const cleanName = stripInvisible(name)
    if (!cleanName) {
      setNameError('required')
      return
    }
    /* One name, one category, per type. The cloud and every transaction, bill
       and template find a category BY NAME, so a second "Food" shares the
       first one's ledger and its delete removes both. Case, spaces and
       invisible characters do not make a name different. Saving a category
       under the name it already has is always fine - it must not start
       failing because of a twin made before this check - and an inflow
       "Food" does not clash with an expense one. */
    if (!(isEdit && cleanName === category!.name)) {
      const key = nameKey(cleanName)
      const taken = allCategories.some(
        c => c.id !== category?.id && (c.type ?? 'expense') === type && nameKey(c.name) === key,
      )
      if (taken) {
        setNameError('taken')
        return
      }
    }
    setSaving(true)
    try {
      /* Only spending has a limit. The field is not offered for an inflow
         category, and what a form saves for one is nothing: any budget one
         held used to count in every budget total. */
      const limit = type === 'inflow' ? 0 : parseMoney(budget) || 0
      const data = { name: cleanName, type, icon, color, budget: limit }

      /* A category that rolls over needs a start month the moment it has a
         limit, or it carries nothing (features/budget/lib/rollover.ts startForLimit). The
         switch stamps the ones that exist when it goes on; this is the one
         made, or given its first limit, after. */
      const globalRollover = !!(await db.meta.get('budgetRollover'))?.value
      const from = startForLimit({
        cat: isEdit ? category : null,
        budget: limit,
        rolls: rollsOver(isEdit ? category : {}, globalRollover),
        month: monthKey(new Date()),
      })
      // What the limit was, so a new one counts from this month and not before.
      const pastLimits = isEdit
        ? limitChange({ cat: category!, budget: limit, month: monthKey(new Date()) })
        : undefined
      const row = { ...data, ...(from ? { rolloverFrom: from } : {}), ...(pastLimits ? { pastLimits } : {}) }

      if (isEdit) {
        // A rename carries to every bill, template and debt that names it (features/categories/lib/categoryRefs.ts).
        await saveCategoryEdit(category!.id!, category!.name, row)
      } else {
        await db.categories.add(row)
      }
      close()
    } catch (e) {
      console.error('[CategoryForm] save failed:', e)
      showToast('Failed to save category', 'error')
      setSaving(false)
    }
  }

  async function handleDeleteDirect() {
    setSaving(true)
    try {
      await db.categories.delete(category!.id!)
      /* Without this the next pull re-adds the category from Supabase. By its
         own sync id when it has one: by name alone, deleting a twin deleted
         the original (sync/sync.ts deleteCategoryRemote). */
      await deleteCategoryRemote(category!.name, category!.type as string, category!.syncId ?? null)
      close()
    } catch (e) {
      console.error('[CategoryForm] delete failed:', e)
      showToast('Failed to delete category', 'error')
      setSaving(false)
    }
  }

  async function handleReassignAndDelete() {
    if (!reassignTarget) return
    setSaving(true)
    try {
      // Transactions, bills, templates and debts all move, and the transactions are marked to sync.
      await reassignAndDeleteCategory(category!, reassignTarget.name)
      await deleteCategoryRemote(category!.name, category!.type as string, category!.syncId ?? null)
      close()
    } catch (e) {
      console.error('[CategoryForm] reassign+delete failed:', e)
      showToast('Failed to delete category', 'error')
      setSaving(false)
    }
  }

  const sheetTitle = {
    form: isEdit ? 'Edit category' : 'New category',
    'confirm-delete': 'Delete category',
    reassign: 'Reassign transactions',
  }[mode]

  /* One action row per mode, pinned by Sheet under the scrolling body.

     They used to be the last thing inside each mode's block, so on a short
     screen you scrolled past the icon grid to reach Save. And the header was
     a sticky opaque bar with a border under it, which clipped the rows
     passing beneath it on a hard straight line - the thing FadeScroller
     exists to avoid, and which every sheet on the primitive now gets. */
  const footer = {
    form: (
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button className="flex-[2]" onClick={handleSave} loading={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add category'}
        </Button>
      </div>
    ),
    'confirm-delete': (
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={() => setMode('form')} disabled={saving}>
          Keep it
        </Button>
        <Button variant="danger" className="flex-[2]" onClick={handleDeleteDirect} loading={saving}>
          {saving ? 'Deleting…' : 'Delete category'}
        </Button>
      </div>
    ),
    reassign: (
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={() => setMode('form')} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="danger"
          className="flex-[2]"
          onClick={handleReassignAndDelete}
          loading={saving}
          disabled={!reassignTarget || reassignOptions.length === 0}
        >
          {saving ? 'Moving…' : 'Reassign & delete'}
        </Button>
      </div>
    ),
  }[mode]

  return (
    <Sheet
      // Typed into and dismissed by accident: asked first (ui/Sheet.tsx).
      unsaved="typed"
      open={open}
      onClose={onClose}
      z={zIndex}
      dismissible={!saving}
      title={sheetTitle}
      titleAction={
        mode === 'form' && isEdit ? (
          <Button variant="dangerTint" size="sm" className="px-4" onClick={runDeleteCheck}>
            Delete
          </Button>
        ) : null
      }
      footer={footer}
    >
      <div>
        {/* Form mode */}
        {mode === 'form' && (
          <div className="pt-5 pb-2 flex flex-col gap-5">
            <Field
              label="Name"
              value={name}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setName(e.target.value)
                setNameError(false)
              }}
              placeholder="e.g. Groceries"
              maxLength={30}
              error={
                nameError === 'taken'
                  ? 'You already have a category with this name'
                  : nameError
                    ? 'Name is required'
                    : null
              }
            />

            <div>
              <SectionLabel>Type</SectionLabel>
              {isEdit ? (
                <p
                  className="h-[48px] flex items-center px-4 rounded-2xl text-sm font-medium text-slate-700 dark:text-slate-300
                  bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.09]"
                >
                  {type === 'expense' ? '↑ Expense' : '↓ Income'}
                  <span className="ml-2 text-xs text-slate-400 dark:text-slate-500 font-normal">(cannot change)</span>
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'expense', label: '↑ Expense' },
                    { value: 'inflow', label: '↓ Income' },
                  ].map(o => (
                    <button
                      key={o.value}
                      onClick={() => {
                        setType(o.value)
                        setNameError(false)
                      }}
                      className={[
                        'press py-3 rounded-full text-sm font-semibold',
                        type === o.value
                          ? 'bg-primary text-on-primary'
                          : 'bg-slate-100 dark:bg-white/[0.07] text-slate-500 dark:text-slate-400',
                      ].join(' ')}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <SectionLabel>Icon</SectionLabel>
              {/* Worth saying out loud, because the preview below now shows
                  the real thing and the two will disagree: a preset name has
                  a drawn icon, and the emoji is what a custom name gets. */}
              {CATEGORY_ICON_BY_NAME({ name: name.trim() }) && (
                <p className="-mt-1 mb-2 text-11 leading-snug text-slate-400 dark:text-slate-500">
                  “{name.trim()}” has its own icon, so it keeps that whichever you pick here.
                </p>
              )}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-100 dark:border-white/[0.07]">
                <div className="grid grid-cols-8 gap-1.5">
                  {EMOJI_OPTIONS.map(e => (
                    <button
                      key={e}
                      onClick={() => setIcon(e)}
                      className={[
                        'h-10 rounded-xl flex items-center justify-center text-20',
                        'press press-icon',
                        icon === e
                          ? 'bg-primary/[0.12] ring-2 ring-primary/40'
                          : 'hover:bg-white dark:hover:bg-white/[0.06]',
                      ].join(' ')}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              {/* The same rail the card designer uses. This was eight rounded
                  rectangles stretched to fill the row and ticked with a white
                  check - the same job as the card's colour row, drawn as a
                  different object two screens away. */}
              <SectionLabel>Colour</SectionLabel>
              <SwatchRail colors={CAT_COLORS} value={color} onChange={setColor} ariaLabel="Category colour" />
            </div>

            <div
              className="flex items-center gap-3 px-4 py-3 rounded-2xl
              bg-slate-50 dark:bg-white/[0.04] border border-slate-100 dark:border-white/[0.07]"
            >
              {/* The glyph this category will really have.

                  CategoryGlyph reads the NAME: a preset name resolves to an
                  SVG and anything else keeps the emoji. Printing the emoji
                  here made the preview disagree with every other screen -
                  type "Food" and the preview showed a box while the
                  transaction list showed a fork and knife. Passing the draft
                  as a category gets both cases right, including the one where
                  the emoji is the answer. */}
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: color + '22' }}
              >
                <CategoryGlyph cat={{ name: name.trim(), color, icon }} size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-white">{name || 'Category name'}</p>
                <p className="text-11 text-slate-400 dark:text-slate-500 mt-0.5">
                  {type === 'expense' ? 'Expense' : 'Income'}
                  {type !== 'inflow' && parseMoney(budget) > 0 && ` · ${fmt(parseMoney(budget))} / mo`}
                </p>
              </div>
            </div>

            {/* Spending only. Money coming in has no limit to stay under, and
                a budget on it counted as one in every total. */}
            {type !== 'inflow' && (
              <Field
                label="Monthly limit"
                type="text"
                inputMode="decimal"
                value={budget === '0' ? '' : budget}
                onChange={moneyChangeHandler(setBudget)}
                left={baseSymbol()}
                placeholder={zeroAmount()}
                /* "Optional — 0 means no budget" was the placeholder, which is
                   three jobs for one line: what goes in the box, that the box is
                   optional, and what zero does. A placeholder can only do the
                   first, and it vanishes the moment you type - which is when the
                   other two still matter. They are the hint now. */
                hint={
                  parseMoney(budget) > 0
                    ? `Spending alerts when you approach ${fmt(parseMoney(budget))} this month`
                    : 'Optional. Leave empty for no limit.'
                }
              />
            )}
          </div>
        )}

        {/* Confirm delete */}
        {mode === 'confirm-delete' && (
          <div className="pt-6 pb-2">
            <div className="flex items-center justify-center gap-3 mb-6">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: (category?.color ?? DEFAULT_ACCENT) + '22' }}
              >
                <CategoryGlyph cat={category} size={24} />
              </div>
              <p className="text-base font-semibold text-slate-800 dark:text-white">{category?.name}</p>
            </div>
            {isDefault && (
              <div className="mb-5 px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Default category</p>
              </div>
            )}
            <p className="text-sm text-center text-slate-500 dark:text-slate-400 mb-1">
              Permanently delete this category?
            </p>
            <p className="text-xs text-center text-slate-400 dark:text-slate-500 mb-7">
              {hasTwin
                ? 'Another category has the same name, so nothing loses its category. This cannot be undone.'
                : 'No transactions are using it. This cannot be undone.'}
            </p>
          </div>
        )}

        {/* Reassign mode */}
        {mode === 'reassign' && (
          <div className="pt-5 pb-2">
            <div
              className="flex items-start gap-3 px-4 py-3.5 mb-5 rounded-2xl
              bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20"
            >
              <span className="shrink-0 mt-0.5 text-amber-500 dark:text-amber-400">
                <IconWarning size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">{usageWords(usage)}</p>
                <p className="text-xs text-amber-600/80 dark:text-amber-500/80 mt-0.5">
                  Choose a replacement before deleting.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 mb-5 px-1">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 flex-1 min-w-0">
                <span className="shrink-0">
                  <CategoryGlyph cat={category} size={16} />
                </span>
                <p className="text-xs font-semibold text-red-600 dark:text-red-400 truncate">{category?.name}</p>
              </div>
              <span className="text-slate-400 dark:text-slate-500 shrink-0 text-sm">→</span>
              <div
                className={[
                  'flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-0',
                  reassignTarget
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20'
                    : 'bg-slate-50 dark:bg-white/[0.04] border-slate-100 dark:border-white/[0.07]',
                ].join(' ')}
              >
                {reassignTarget ? (
                  <>
                    <span className="shrink-0 leading-none">
                      <CategoryGlyph cat={reassignTarget} size={16} />
                    </span>
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                      {reassignTarget.name}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500">Pick below</p>
                )}
              </div>
            </div>

            <SectionLabel>Reassign to</SectionLabel>
            {reassignOptions.length === 0 ? (
              <div className="py-6 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.04] mb-5">
                <p className="text-sm text-slate-400 dark:text-slate-500">No other categories available</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2 mb-5">
                {reassignOptions.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setReassignTarget(cat)}
                    className={[
                      'flex items-center gap-3 px-4 py-3 rounded-2xl text-left',
                      'press',
                      reassignTarget?.id === cat.id
                        ? 'ring-2 ring-primary/40 bg-primary/[0.06] dark:bg-primary/[0.12]'
                        : 'bg-slate-50 dark:bg-white/[0.04] active:bg-slate-100 dark:active:bg-white/[0.08]',
                    ].join(' ')}
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: (cat.color ?? DEFAULT_ACCENT) + '22' }}
                    >
                      <CategoryGlyph cat={cat} size={18} />
                    </div>
                    <p className="flex-1 text-sm font-semibold text-slate-800 dark:text-white truncate">{cat.name}</p>
                    {reassignTarget?.id === cat.id && (
                      <span className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0">
                        <IconCheck size={13} strokeWidth="3" stroke="white" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}
