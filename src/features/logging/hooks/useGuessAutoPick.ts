import { useEffect } from 'react'

import type { CategoryGuess } from './useCategoryGuess'
import type { Category } from '@/types'
import type { Dispatch, SetStateAction } from 'react'

/**
 * Puts the guessed category in place while the category is still the app's
 * to choose, and takes it back out once the guess stops fitting.
 */
export function useGuessAutoPick({
  guess,
  guessedId,
  catChosen,
  isEdit,
  splitLegs,
  setCategory,
  setGuessedId,
  setCatError,
}: {
  guess: CategoryGuess | null
  guessedId: number | null | undefined
  catChosen: boolean
  isEdit: boolean
  splitLegs: unknown[] | null
  setCategory: Dispatch<SetStateAction<Category | null>>
  setGuessedId: (id: number | null | undefined) => void
  setCatError: (error: boolean) => void
}) {
  useEffect(() => {
    if (catChosen || isEdit || splitLegs) return
    if (guess) {
      setCategory(prev => (prev?.id === guess.category.id ? prev : guess.category))
      setGuessedId(guess.category.id)
      setCatError(false)
    } else if (guessedId != null) {
      setCategory(prev => (prev?.id === guessedId ? null : prev))
      setGuessedId(null)
    }
    // The setters are React's own, which never change, so listing them adds no re-runs.
  }, [guess, guessedId, catChosen, isEdit, splitLegs, setCategory, setGuessedId, setCatError])
}
