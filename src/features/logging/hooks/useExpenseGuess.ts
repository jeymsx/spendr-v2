import { useState } from 'react'

import { useCategoryGuess } from './useCategoryGuess'

import type { Category } from '@/types'

/**
 * The category this description has meant before (features/logging/hooks/useCategoryGuess):
 * "Jollibee" is Food because that is what it has always been. Only while
 * the category is still the app's to choose - one you picked, or one a
 * template, a quick log or the row being edited brought, is never replaced
 * by a guess. The label under the heading says "From your history" only
 * when it WAS history; a built-in merchant, a typo or the category's own
 * name in the text is a "Suggested".
 */
export function useExpenseGuess({
  description,
  categories,
  isEdit,
  category,
}: {
  description: string
  categories: Category[]
  isEdit: boolean
  category: Category | null
}) {
  const guess = useCategoryGuess(description, 'expense', categories)
  const [catChosen, setCatChosen] = useState(false)
  /* The id the app itself picked, so a guess that stops fitting - "Grab"
     changed to "Office supplies" - is let go of rather than passing for your
     own choice. */
  const [guessedId, setGuessedId] = useState<number | null | undefined>(null)
  const guessed = !isEdit && !catChosen && category != null && category.id === guessedId
  return { guess, catChosen, setCatChosen, guessedId, setGuessedId, guessed }
}
