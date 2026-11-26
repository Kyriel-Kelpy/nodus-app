import { useMemo } from 'react'
import { demoFavoriteCards, demoRecentCards, demoWorkspaces } from '../mocks/demoData'
import {
  getFavoriteCardSummaries,
  getRecentCardSummaries,
  getWorkspaceSummaries,
} from '../services/database'
import type { CardSummary, Workspace } from '../types'
import { useLiveData } from './useLiveData'

const RECENT_LIMIT = 10
const FAVORITES_LIMIT = 100

export interface ShellData {
  workspaces: Workspace[]
  recentCards: CardSummary[]
  favoriteCards: CardSummary[]
  isLoading: boolean
  error: string | null
}

const EMPTY_WORKSPACES: Workspace[] = []
const EMPTY_CARDS: CardSummary[] = []

// Données fictives : jamais écrites en base, uniquement affichées.
const DEMO_DATA: ShellData = {
  workspaces: demoWorkspaces,
  recentCards: demoRecentCards,
  favoriteCards: demoFavoriteCards,
  isLoading: false,
  error: null,
}

export function useShellData(demoEnabled: boolean): ShellData {
  const workspacesQuery = useLiveData(getWorkspaceSummaries, [])
  const recentQuery = useLiveData(() => getRecentCardSummaries(RECENT_LIMIT), [])
  const favoritesQuery = useLiveData(() => getFavoriteCardSummaries(FAVORITES_LIMIT), [])

  const isLoading =
    workspacesQuery.isLoading || recentQuery.isLoading || favoritesQuery.isLoading
  const error = workspacesQuery.error ?? recentQuery.error ?? favoritesQuery.error
  const errorMessage = error ? error.message : null

  return useMemo<ShellData>(() => {
    if (demoEnabled) return DEMO_DATA
    return {
      workspaces: workspacesQuery.data ?? EMPTY_WORKSPACES,
      recentCards: recentQuery.data ?? EMPTY_CARDS,
      favoriteCards: favoritesQuery.data ?? EMPTY_CARDS,
      isLoading,
      error: errorMessage,
    }
  }, [
    demoEnabled,
    workspacesQuery.data,
    recentQuery.data,
    favoritesQuery.data,
    isLoading,
    errorMessage,
  ])
}