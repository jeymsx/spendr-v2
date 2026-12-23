// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetGuards } from '@/shared/lib/backGuard'

import Menu, { anchorOf, MenuItem, MenuSep } from './Menu'

import type { MenuAnchor } from './Menu'

beforeEach(() => resetGuards())
afterEach(cleanup)

function Page({ onPin, onDelete }: { onPin: () => void; onDelete: () => void }) {
  const [at, setAt] = useState<MenuAnchor | null>(null)
  return (
    <>
      <button onClick={e => setAt(anchorOf(e.currentTarget))}>Options</button>
      <Menu at={at} onClose={() => setAt(null)} label="Note options">
        <MenuItem onSelect={onPin}>Pin note</MenuItem>
        <MenuSep />
        <MenuItem danger onSelect={onDelete}>
          Delete note
        </MenuItem>
      </Menu>
    </>
  )
}

const open = async () => {
  const pin = vi.fn()
  const del = vi.fn()
  render(<Page onPin={pin} onDelete={del} />)
  const button = screen.getByText('Options')
  button.focus()
  fireEvent.click(button)
  const menu = await screen.findByRole('menu', { name: 'Note options' })
  await waitFor(() => expect(document.activeElement).toBe(menu))
  return { pin, del, button, menu }
}
const gone = () => waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

describe('Menu', () => {
  it('closes, then does what was picked, once', async () => {
    const { pin, del } = await open()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pin note' }))
    await gone()
    await waitFor(() => expect(pin).toHaveBeenCalledTimes(1))
    expect(del).not.toHaveBeenCalled()
  })

  it('goes at a press outside it, and nothing is picked', async () => {
    const { pin, del, menu } = await open()
    fireEvent.pointerDown(menu.previousElementSibling!)
    await gone()
    expect(pin).not.toHaveBeenCalled()
    expect(del).not.toHaveBeenCalled()
  })

  it('moves with the arrows, round the ends, and Escape gives the button back its focus', async () => {
    const { button, menu } = await open()
    fireEvent.keyDown(menu, { key: 'ArrowDown' })
    expect(document.activeElement?.textContent).toBe('Pin note')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(document.activeElement?.textContent).toBe('Delete note')
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    })
    expect(document.activeElement).toBe(button)
    await gone()
  })
})
