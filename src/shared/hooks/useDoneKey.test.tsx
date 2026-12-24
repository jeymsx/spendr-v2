// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useDoneKey } from './useDoneKey'

function Page({ onEnter }: { onEnter?: () => void }) {
  useDoneKey()
  return (
    <>
      <input aria-label="Name" />
      <input aria-label="Search" enterKeyHint="search" onKeyDown={onEnter} />
      <textarea aria-label="Note" />
    </>
  )
}

afterEach(cleanup)

describe('useDoneKey', () => {
  it('names the key Done and puts the keyboard away on it', () => {
    render(<Page />)
    const field = screen.getByLabelText('Name')
    field.focus()
    expect(field.getAttribute('enterkeyhint')).toBe('done')
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(document.activeElement).not.toBe(field)
  })

  it('leaves a field that has a use for the key alone', () => {
    const onEnter = vi.fn()
    render(<Page onEnter={onEnter} />)
    const field = screen.getByLabelText('Search')
    field.focus()
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onEnter).toHaveBeenCalled()
    expect(document.activeElement).toBe(field)
    expect(field.getAttribute('enterkeyhint')).toBe('search')
  })

  it('leaves Return in a note as a new line', () => {
    render(<Page />)
    const note = screen.getByLabelText('Note')
    note.focus()
    fireEvent.keyDown(note, { key: 'Enter' })
    expect(document.activeElement).toBe(note)
  })
})
