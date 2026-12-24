import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, useMemo, useLayoutEffect, useRef } from 'react'

import db from '@/db/db'
import { IconPlus, IconTrash } from '@/shared/components/Icons'
import SubPage from '@/shared/components/SubPage'
import { useHoldMenu } from '@/shared/hooks/useHoldMenu'
import { useSortSensors } from '@/shared/hooks/useSortSensors'
import { useTable } from '@/shared/hooks/useTable'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import DragHandle from '@/shared/ui/DragHandle'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'
import Menu, { MenuItem } from '@/shared/ui/Menu'
import Segmented from '@/shared/ui/Segmented'

import { CategoryRow, CategoryPresetsSheet } from './Categories'
import { CategoryFormSheet } from './CategoryForm'

import type { CategoryRowProps } from './Categories'
import type { Category } from '@/types'
import type { DragEndEvent } from '@dnd-kit/core'

// ── Sortable category row (for drag-to-reorder) ────────────────────────────────

function SortableCategoryRow({ cat, onTap, bind }: CategoryRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cat.id! })
  const style = { transform: CSS.Transform.toString(transform), transition }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={[
        'flex items-center',
        isDragging
          ? 'relative z-10 rounded-2xl bg-lifted shadow-2xl ring-1 ring-primary/30 opacity-95 scale-[1.02]'
          : '',
      ].join(' ')}
    >
      <DragHandle name={cat.name} {...attributes} {...listeners} />
      {/* Row content fills remaining space */}
      <div className="flex-1 min-w-0">
        <CategoryRow cat={cat} onTap={onTap} bind={bind} />
      </div>
    </div>
  )
}

// ── The page ───────────────────────────────────────────────────────────────────

/**
 * The categories and their order, at /settings/categories. Editing one and
 * browsing the presets are sheets over it.
 */
export function CategoriesPage() {
  const menu = useHoldMenu<Category>()
  const [activeTab, setActiveTab] = useState('expense')
  const [formOpen, setFormOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | null>(null)
  const [formStartDelete, setFormStartDelete] = useState(false)
  const [browseOpen, setBrowseOpen] = useState(false)
  const isDraggingRef = useRef(false)
  // Local ordered list used during and after drag (separate per tab)
  const [localExpense, setLocalExpense] = useState<Category[]>([])
  const [localInflow, setLocalInflow] = useState<Category[]>([])

  const categories = useTable('categories')
  /* No transactions query any more. This screen read EVERY transaction in the
     database - a live query that re-ran on each new expense - to draw the
     budget bar that used to sit at the top. The bar has gone to the pages
     that own it, and the read went with it. */

  const expenseCats = useMemo(
    () =>
      (categories ?? [])
        .filter(c => c.type === 'expense')
        .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999) || a.name.localeCompare(b.name)),
    [categories],
  )
  const inflowCats = useMemo(
    () =>
      (categories ?? [])
        .filter(c => c.type === 'inflow')
        .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999) || a.name.localeCompare(b.name)),
    [categories],
  )

  /* Sync local lists from DB only when not dragging. Before the first paint:
     the page opened on "No expense categories" for a frame, and the list
     then pushed the button under it down the screen. */
  useLayoutEffect(() => {
    if (!isDraggingRef.current) setLocalExpense(expenseCats)
  }, [expenseCats])
  useLayoutEffect(() => {
    if (!isDraggingRef.current) setLocalInflow(inflowCats)
  }, [inflowCats])

  const visibleCats = activeTab === 'expense' ? localExpense : localInflow
  const setVisibleCats = activeTab === 'expense' ? setLocalExpense : setLocalInflow

  const sensors = useSortSensors()

  function handleDragStart() {
    isDraggingRef.current = true
  }

  async function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      isDraggingRef.current = false
      return
    }
    const oldIdx = visibleCats.findIndex(c => c.id === active.id)
    const newIdx = visibleCats.findIndex(c => c.id === over.id)
    if (oldIdx === -1 || newIdx === -1) {
      isDraggingRef.current = false
      return
    }
    const reordered = arrayMove(visibleCats, oldIdx, newIdx)
    setVisibleCats(reordered)
    const now = new Date().toISOString()
    await Promise.all(reordered.map((cat, i) => db.categories.update(cat.id!, { sort_order: i, updatedAt: now })))
    isDraggingRef.current = false
  }

  function openAdd() {
    setEditingCat(null)
    setFormStartDelete(false)
    setTimeout(() => setFormOpen(true), 0)
  }
  function openEdit(cat: Category) {
    setEditingCat(cat)
    setFormStartDelete(false)
    setTimeout(() => setFormOpen(true), 0)
  }
  function openDelete(cat: Category) {
    setEditingCat(cat)
    setFormStartDelete(true)
    setTimeout(() => setFormOpen(true), 0)
  }

  const tabBar = (
    <Segmented
      label="Which categories"
      options={[
        { value: 'expense', label: 'Expense', count: expenseCats.length },
        { value: 'inflow', label: 'Income', count: inflowCats.length },
      ]}
      value={activeTab}
      onChange={setActiveTab}
    />
  )

  const listBody = (
    <>
      <Card surface="list" clip className="mx-5 mb-3">
        {categories === undefined ? null : visibleCats.length === 0 ? (
          <EmptyState size="sm" art="tiles" title={`No ${activeTab === 'inflow' ? 'income' : activeTab} categories`} />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={visibleCats.map(c => c.id!)} strategy={verticalListSortingStrategy}>
              {visibleCats.map((cat, i) => (
                <div key={cat.id}>
                  <SortableCategoryRow cat={cat} onTap={openEdit} bind={menu.bind} />
                  {i < visibleCats.length - 1 && <Divider inset="glyph" />}
                </div>
              ))}
            </SortableContext>
          </DndContext>
        )}
      </Card>

      <div className="px-5 pb-6">
        <Button variant="secondary" block onClick={() => setBrowseOpen(true)}>
          Browse presets
        </Button>
      </div>
    </>
  )

  const nestedSheets = (
    <>
      <Menu
        at={menu.open?.at ?? null}
        align={menu.open?.align}
        onClose={menu.close}
        label={menu.open ? menu.open.item.name : ''}
      >
        <MenuItem icon={<IconTrash size={18} />} danger onSelect={() => menu.open && openDelete(menu.open.item)}>
          Delete category
        </MenuItem>
      </Menu>
      <CategoryFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        category={editingCat}
        defaultType={activeTab}
        allCategories={categories ?? []}
        startAtDelete={formStartDelete}
        zIndex={110}
      />
      <CategoryPresetsSheet
        open={browseOpen}
        onClose={() => setBrowseOpen(false)}
        activeTab={activeTab}
        existingCategories={categories ?? []}
      />
    </>
  )

  return (
    <>
      <SubPage
        title="Categories"
        action={
          <IconButton label="New category" variant="primary" onClick={openAdd}>
            <IconPlus />
          </IconButton>
        }
      >
        <div className="px-5 pb-1">{tabBar}</div>
        <div className="pt-4">{listBody}</div>
      </SubPage>
      {nestedSheets}
    </>
  )
}
