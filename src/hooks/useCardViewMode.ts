import { useLocalStorage } from './useLocalStorage'

export type CardViewMode = 'grid' | 'list'

/** Mode d'affichage des cartes (grille ou liste), mémorisé entre les visites. */
export function useCardViewMode() {
  const [stored, setStored] = useLocalStorage<string>('nodus:cards-view', 'grid')
  const mode: CardViewMode = stored === 'list' ? 'list' : 'grid'
  const setMode = (next: CardViewMode) => setStored(next)
  return [mode, setMode] as const
}