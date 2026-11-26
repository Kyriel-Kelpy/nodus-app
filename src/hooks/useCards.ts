import {
  getCard,
  getCardPath,
  listCardsByWorkspace,
  listChildren,
  listFavoriteCards,
  listRecentCards,
  listRootCards,
} from '../services/database'
import type { CardRecord } from '../types/models'
import { useLiveData } from './useLiveData'

export function useCard(cardId: string | undefined) {
  return useLiveData<CardRecord | undefined>(
    () => (cardId ? getCard(cardId) : Promise.resolve(undefined)),
    [cardId],
  )
}

export function useWorkspaceCards(workspaceId: string | undefined) {
  return useLiveData<CardRecord[]>(
    () => (workspaceId ? listCardsByWorkspace(workspaceId) : Promise.resolve([])),
    [workspaceId],
  )
}

export function useRootCards(workspaceId: string | undefined) {
  return useLiveData<CardRecord[]>(
    () => (workspaceId ? listRootCards(workspaceId) : Promise.resolve([])),
    [workspaceId],
  )
}

export function useChildCards(parentId: string | undefined) {
  return useLiveData<CardRecord[]>(
    () => (parentId ? listChildren(parentId) : Promise.resolve([])),
    [parentId],
  )
}

/** Chemin de la racine à la carte : base du futur fil d'Ariane des cartes. */
export function useCardPath(cardId: string | undefined) {
  return useLiveData<CardRecord[]>(
    () => (cardId ? getCardPath(cardId) : Promise.resolve([])),
    [cardId],
  )
}

export function useRecentCards(limit = 10) {
  return useLiveData<CardRecord[]>(() => listRecentCards(limit), [limit])
}

export function useFavoriteCards(limit = 100) {
  return useLiveData<CardRecord[]>(() => listFavoriteCards(limit), [limit])
}