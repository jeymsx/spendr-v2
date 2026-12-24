// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import Moments from './Moments'

vi.mock('./AchievementContext', () => ({
  useAchievements: () => ({ celebrating: { id: 'streak-3' }, dismissCelebration: () => {} }),
}))
vi.mock('./Celebration', () => ({ default: () => <p>Reached</p> }))
afterEach(cleanup)

it('waits while the yearly Wrapped is open, and shows once it is closed', async () => {
  let go: ReturnType<typeof useNavigate>
  const Go = () => {
    go = useNavigate()
    return null
  }
  render(
    <MemoryRouter initialEntries={['/wrapped/2026']}>
      <Go />
      <Moments />
    </MemoryRouter>,
  )
  await act(async () => {})
  expect(screen.queryByText('Reached')).toBeNull()
  await act(async () => go('/'))
  expect(await screen.findByText('Reached')).toBeTruthy()
})
