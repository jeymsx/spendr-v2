// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import DataTable from './DataTable'

import type { RowKey } from './DataTable'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const rows = ['Rent', 'Water', 'Power', 'Phone'].map((name, i) => ({ id: i + 1, name }))
const post = vi.fn()
const openRow = vi.fn()

function Table() {
  const [selected, setSelected] = useState<Set<RowKey>>(new Set())
  return (
    <>
      <output>{[...selected].sort().join(',')}</output>
      <DataTable
        rows={rows}
        rowKey={r => r.id}
        columns={[
          { key: 'name', header: 'Name', render: r => r.name },
          { key: 'do', header: '', render: r => <button onClick={() => post(r.name)}>Post {r.name}</button> },
        ]}
        selected={selected}
        onSelectedChange={setSelected}
        onRowClick={openRow}
      />
    </>
  )
}
const setup = () => {
  post.mockClear()
  openRow.mockClear()
  render(<Table />)
}
const picked = () => screen.getByRole('status').textContent
const boxes = () => screen.getAllByRole('checkbox', { name: 'Select row' })

describe('DataTable', () => {
  /* The row took Enter from the buttons in it: Enter on Post now opened the bill, and nothing was posted. */
  it('leaves Enter and Space to a button inside a row', () => {
    setup()
    const button = screen.getByRole('button', { name: 'Post Water' })
    expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(true)
    expect(fireEvent.keyDown(button, { key: ' ' })).toBe(true)
    expect(openRow).not.toHaveBeenCalled()
    expect(picked()).toBe('')
  })

  it('opens the focused row on Enter and selects it on Space', () => {
    setup()
    const row = screen.getByText('Water').closest('tr')!
    fireEvent.keyDown(row, { key: 'Enter' })
    expect(openRow).toHaveBeenCalledWith(rows[1])
    fireEvent.keyDown(row, { key: ' ' })
    expect(picked()).toBe('2')
  })

  it('selects every row between two with Shift, by the box or the row, and clears them the same way', () => {
    setup()
    fireEvent.click(boxes()[0])
    fireEvent.click(boxes()[2], { shiftKey: true })
    expect(picked()).toBe('1,2,3')
    fireEvent.click(screen.getByText('Phone'), { shiftKey: true })
    expect(picked()).toBe('1,2,3,4')
    expect(openRow).not.toHaveBeenCalled()
    fireEvent.click(boxes()[3])
    fireEvent.click(boxes()[1], { shiftKey: true })
    expect(picked()).toBe('1')
  })

  it('does not open a row whose text was just selected, to copy it', () => {
    setup()
    const cell = screen.getByText('Power')
    vi.spyOn(window, 'getSelection').mockReturnValue({
      isCollapsed: false,
      anchorNode: cell.firstChild,
    } as unknown as Selection)
    fireEvent.click(cell)
    expect(openRow).not.toHaveBeenCalled()
  })
})
