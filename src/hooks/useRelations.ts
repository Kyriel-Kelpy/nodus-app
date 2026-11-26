import { getRelatedCards, listRelationsForCard } from '../services/database'
import type { RelatedCard } from '../services/database'
import type { CardRelationRecord } from '../types/models'
import { useLiveData } from './useLiveData'

export function useCardRelations(cardId: string | undefined) {
  return useLiveData<CardRelationRecord[]>(
    () => (cardId ? listRelationsForCard(cardId) : Promise.resolve([])),
    [cardId],
  )
}

export function useRelatedCards(cardId: string | undefined) {
  return useLiveData<RelatedCard[]>(
    () => (cardId ? getRelatedCards(cardId) : Promise.resolve([])),
    [cardId],
  )
}