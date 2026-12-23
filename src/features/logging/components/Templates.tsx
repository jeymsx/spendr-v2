/**
 * Quick templates: the list, the editor, and the page they live on.
 *
 * Lifted out of Settings.tsx unchanged. It is a self-contained feature - a row,
 * a form sheet, a manager, and the two shells that present the manager as
 * either a sheet or a page - and it had no business sharing a file with the
 * accent picker and the privacy policy.
 */
import { useState, useMemo, useEffect } from 'react'

import db from '@/db/db'
import AccountPickerSheet from '@/features/accounts/components/AccountPickerSheet'
import AccountSelectRow from '@/features/accounts/components/AccountSelectRow'
import { useCreditAvailMap } from '@/features/accounts/hooks/useCreditAvailMap'
import CategoryPickerSheet from '@/features/categories/components/CategoryPickerSheet'
import CategoryRail from '@/features/categories/components/CategoryRail'
import { useDeleteTemplate } from '@/features/logging/hooks/useDeleteTemplate'
import { IconPlus, IconArrowDown } from '@/shared/components/Icons'
import SubPage from '@/shared/components/SubPage'
import { useHoldMenu } from '@/shared/hooks/useHoldMenu'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { zeroAmount } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler, numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { useToast } from '@/shared/providers/ToastContext'
import AmountInput from '@/shared/ui/AmountInput'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import { fieldFrame } from '@/shared/ui/Field'
import IconButton from '@/shared/ui/IconButton'
import SectionLabel from '@/shared/ui/SectionLabel'
import Segmented from '@/shared/ui/Segmented'
import Sheet from '@/shared/ui/Sheet'

import TemplateRow, { TemplateMenu } from './TemplateRow'

import type { Account, Category, Template } from '@/types'

const TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'inflow', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
]

// ── Template form sheet ────────────────────────────────────────────────────────

export interface TemplateFormSheetProps {
  open: boolean
  onClose: () => void
  /** The one being edited; none for a new one. */
  template: Template | null
  allAccounts: Account[]
  allCategories: Category[]
}

export function TemplateFormSheet({ open, onClose, template, allAccounts, allCategories }: TemplateFormSheetProps) {
  const { showToast } = useToast()
  const remove = useDeleteTemplate()
  /* No `closing` flag and no scroll lock: this is a <Sheet>, which owns the
     overlay, the panel, the grab handle, the scroll lock, Escape, the focus
     trap and the 240ms exit, and `open` is the only thing that decides any
     of it. */
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState('expense')
  const [amountStr, setAmountStr] = useState('0')
  const [category, setCategory] = useState<Category | null>(null)
  const [account, setAccount] = useState<Account | null>(null)
  const [fromAcct, setFromAcct] = useState<Account | null>(null)
  const [toAcct, setToAcct] = useState<Account | null>(null)
  const [nameError, setNameError] = useState(false)
  const [showCat, setShowCat] = useState(false)
  const [showAcct, setShowAcct] = useState(false)
  const [showFrom, setShowFrom] = useState(false)
  const [showTo, setShowTo] = useState(false)

  const creditAvailMap = useCreditAvailMap(allAccounts ?? [])

  const isEdit = !!template?.id
  const expenseCats = (allCategories ?? []).filter(c => c.type === 'expense')
  const inflowCats = (allCategories ?? []).filter(c => c.type === 'inflow')
  const visibleCats = type === 'inflow' ? inflowCats : expenseCats

  useEffect(() => {
    if (!open) return
    // Hydrate-on-open. The sheet renders null when closed but stays
    // mounted through its own exit animation, so the parent can neither
    // unmount nor re-key it to reset these fields for the next record.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaving(false)
    setNameError(false)
    if (template?.id) {
      setName(template.name ?? '')
      setType(template.type ?? 'expense')
      setAmountStr(numToMoneyStr(template.amount ?? 0))
      setCategory((allCategories ?? []).find(c => c.name === template.category) ?? null)
      setAccount((allAccounts ?? []).find(a => a.name === template.account) ?? null)
      setFromAcct((allAccounts ?? []).find(a => a.name === template.fromAccount) ?? null)
      setToAcct((allAccounts ?? []).find(a => a.name === template.toAccount) ?? null)
    } else {
      setName('')
      setType('expense')
      setAmountStr('0')
      setCategory(null)
      setAccount(null)
      setFromAcct(null)
      setToAcct(null)
    }
    // Hydrates the form when the sheet opens. Listing every field would
    // re-run the effect that SETS them and clobber edits in progress;
    // `open` plus the record id is what actually means "something else is
    // being edited now".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, template?.id])

  async function handleSave() {
    if (!name.trim()) {
      setNameError(true)
      return
    }
    setSaving(true)
    try {
      const data = {
        name: name.trim(),
        type,
        amount: parseMoney(amountStr) || 0,
        /* The template's name IS its note. There were two fields - "Template
           name" and "Default note" - and on every template anyone actually
           made they said the same thing twice: "Grab to work" and "Grab". One
           field, written to both columns, so the picker has a name and the
           confirm sheet opens with the note already filled. */
        description: name.trim(),
        category: category?.name ?? null,
        account: account?.name ?? null,
        fromAccount: fromAcct?.name ?? null,
        toAccount: toAcct?.name ?? null,
      }
      if (isEdit) {
        await db.templates.update(template!.id!, data)
      } else {
        await db.templates.add({ ...data, createdAt: new Date().toISOString() })
      }
      onClose()
    } catch (e) {
      console.error('[TemplateForm] save failed:', e)
      showToast('Could not save the template. Try again.', 'error')
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit) return
    setSaving(true)
    if (await remove(template!)) onClose()
    else setSaving(false)
  }

  return (
    <>
      {/* The same z 120 it drew by hand - it opens from the template manager
          at 110 and has to sit above it - and the same 45% scrim. Sheet's
          default `bg-panel` surface is exactly the one this had, so
          no `surface` here.

          92vh goes through `maxHeight` rather than the old max-h utility:
          that prop is what sets --sheet-max, and an inline height would
          outrank `html.web .sheet-panel`, which is the rule that makes this a
          centred modal on desktop. Asking for a height also docks the panel,
          which is where this one already sat.

          The action row moves out of the scrolling body into Sheet's pinned
          footer, so a form long enough to scroll cannot push Save out of
          reach. */}
      <Sheet
        open={open}
        onClose={onClose}
        // Typed into and dismissed by accident: asked first (ui/Sheet.tsx).
        unsaved="typed"
        z={120}
        maxHeight="92vh"
        /* The `if (saving) return` the old local close() opened with: a sheet
           that is writing a template must not be dismissed out from under the
           write. */
        dismissible={!saving}
        title={
          isEdit
            ? `Edit ${(TYPES.find(t => t.value === type) ?? TYPES[0]).label.toLowerCase()} template`
            : 'New template'
        }
        titleAction={
          isEdit ? (
            <Button variant="dangerTint" size="sm" className="px-4" onClick={handleDelete} disabled={saving}>
              Delete
            </Button>
          ) : null
        }
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button className="flex-[2]" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add template'}
            </Button>
          </div>
        }
      >
        {/* The add forms' layout, because this is the same form.

              A template IS a pre-filled expense, inflow or transfer, and this
              screen asked for the same five things the add pages ask for -
              in a different order, with different controls, and with the
              amount as the third of six identical 48px rows. So: the figure
              large and first, the type under it, then the same rail and the
              same account row those pages use. */}
        <div className="pb-2">
          <div className="flex flex-col items-center px-6 pt-6 pb-6">
            <AmountInput
              size="page"
              value={amountStr === '0' ? '' : amountStr}
              onChange={moneyChangeHandler(setAmountStr)}
              placeholder={zeroAmount()}
              label="Default amount"
            />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 tracking-wide">Default amount</p>
          </div>

          {/* The type, directly under the figure: it decides its sign and
              everything below. Only for a new one, since changing it later
              would strand the category and the accounts; the title says which
              an old one is. */}
          {!isEdit && (
            <div className="mb-6">
              <Segmented
                label="Type"
                options={TYPES}
                value={type}
                onChange={t => {
                  setType(t)
                  setCategory(null)
                  setAccount(null)
                  setFromAcct(null)
                  setToAcct(null)
                }}
              />
            </div>
          )}

          <div className="flex flex-col gap-5">
            {/* Description - which is the template's name. */}
            <div>
              <div className="flex items-baseline gap-2">
                <SectionLabel>Description</SectionLabel>
                {nameError && <p className="text-xs font-medium text-red-500 dark:text-red-400 mb-1.5">Required</p>}
              </div>
              <div className={fieldFrame(nameError)}>
                <input
                  value={name}
                  onChange={e => {
                    setName(e.target.value)
                    setNameError(false)
                  }}
                  placeholder="Jeep fare, morning coffee"
                  maxLength={40}
                  className="flex-1 min-w-0 bg-transparent outline-none
                      text-sm font-medium text-slate-800 dark:text-white
                      placeholder-slate-400 dark:placeholder-slate-500 placeholder:font-normal"
                />
              </div>
            </div>

            {/* Category - the rail, not a row that opens another sheet. */}
            {type !== 'transfer' && (
              <div>
                <SectionLabel>Category</SectionLabel>
                <CategoryRail categories={visibleCats} selected={category} onSelect={setCategory} gutter={20} />
              </div>
            )}

            {/* Account, or the two legs - the same control the add forms
                  use, so an account is its card here too. */}
            {type !== 'transfer' ? (
              <div>
                <SectionLabel>Account</SectionLabel>
                <AccountSelectRow
                  account={account}
                  creditAvailable={account ? creditAvailMap?.[account.name] : null}
                  onClick={() => setShowAcct(true)}
                />
              </div>
            ) : (
              /* The transfer page's arrangement: two rows and an arrow,
                   no headings. A heading over each would be 25px of one-sided
                   weight above the connector, so the divider would never sit
                   in the middle of the gap it divides - and the arrow already
                   says which way the money goes, in one glyph instead of two
                   words. The role survives for a screen reader in ariaLabel,
                   which is the only thing the headings were carrying. */
              <>
                <AccountSelectRow
                  account={fromAcct}
                  emptyText="Select source"
                  ariaLabel="Transfer from"
                  creditAvailable={fromAcct ? creditAvailMap?.[fromAcct.name] : null}
                  onClick={() => setShowFrom(true)}
                />

                <div className="flex items-center gap-3 px-1">
                  <Divider className="flex-1" />
                  <div
                    className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/[0.07]
                      flex items-center justify-center text-slate-400 dark:text-slate-500"
                  >
                    <IconArrowDown />
                  </div>
                  <Divider className="flex-1" />
                </div>

                <AccountSelectRow
                  account={toAcct}
                  emptyText="Select destination"
                  ariaLabel="Transfer to"
                  creditAvailable={toAcct ? creditAvailMap?.[toAcct.name] : null}
                  onClick={() => setShowTo(true)}
                />
              </>
            )}
          </div>
        </div>
      </Sheet>

      {/* Nested pickers */}
      <CategoryPickerSheet
        open={showCat}
        onClose={() => setShowCat(false)}
        categories={visibleCats}
        selected={category}
        onSelect={c => {
          setCategory(c as Category)
          setShowCat(false)
        }}
      />
      <AccountPickerSheet
        open={showAcct}
        onClose={() => setShowAcct(false)}
        accounts={allAccounts ?? []}
        selected={account}
        onSelect={(a: Account) => {
          setAccount(a)
          setShowAcct(false)
        }}
      />
      <AccountPickerSheet
        open={showFrom}
        onClose={() => setShowFrom(false)}
        accounts={allAccounts ?? []}
        selected={fromAcct}
        onSelect={(a: Account) => {
          setFromAcct(a)
          setShowFrom(false)
        }}
        exclude={toAcct ? [toAcct.id] : []}
      />
      <AccountPickerSheet
        open={showTo}
        onClose={() => setShowTo(false)}
        accounts={allAccounts ?? []}
        selected={toAcct}
        onSelect={(a: Account) => {
          setToAcct(a)
          setShowTo(false)
        }}
        exclude={fromAcct ? [fromAcct.id] : []}
      />
    </>
  )
}

// ── The page ───────────────────────────────────────────────────────────────────

/** Quick templates: the list at /settings/templates, and the form over it. */
export function TemplatesPage() {
  const remove = useDeleteTemplate()
  const menu = useHoldMenu<Template>()
  const [formOpen, setFormOpen] = useState(false)
  const [editingTpl, setEditingTpl] = useState<Template | null>(null)

  const templates = useLiveQuery(() => db.templates.toArray(), [])
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])

  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])

  function openForm(tpl: Template | null) {
    setEditingTpl(tpl)
    setTimeout(() => setFormOpen(true), 0)
  }

  return (
    <>
      <SubPage
        title="Quick templates"
        action={
          <IconButton label="New template" variant="primary" onClick={() => openForm(null)}>
            <IconPlus />
          </IconButton>
        }
      >
        <div className="px-5 pt-4 pb-8">
          {templates === undefined ? null : templates.length === 0 ? (
            <EmptyState
              art="template"
              title="No templates yet"
              body="Something you log often, filled in and ready. You can also save one while logging."
              action={<Button onClick={() => openForm(null)}>New template</Button>}
            />
          ) : (
            <Card surface="list" clip>
              {templates.map((tpl, i) => (
                <div key={tpl.id}>
                  {i > 0 && <Divider inset="row" />}
                  <TemplateRow
                    tpl={tpl}
                    cat={catMap[tpl.category as string]}
                    onPick={openForm}
                    bind={menu.bind}
                    chevron
                  />
                </div>
              ))}
            </Card>
          )}
        </div>
      </SubPage>
      <TemplateMenu open={menu.open} onClose={menu.close} onDelete={remove} />
      <TemplateFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        template={editingTpl}
        allAccounts={accounts ?? []}
        allCategories={categories ?? []}
      />
    </>
  )
}
