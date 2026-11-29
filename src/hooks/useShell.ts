import { createContext, useContext } from 'react'
import type { CardSummary, Workspace } from '../types'

export interface ShellContextValue {
  workspaces: Workspace[]
  recentCards: CardSummary[]
  favoriteCards: CardSummary[]
  /** Vrai pendant la première lecture de la base. Toujours faux en mode démo. */
  isLoading: boolean
  /** Message d'erreur si la base locale est inaccessible, sinon null. */
  dataError: string | null
  demoEnabled: boolean
  setDemoEnabled: (enabled: boolean) => void
  notify: (message: string) => void
  /** Ouvre la fenêtre de création d'espace. Inactif (avec message) en mode démonstration. */
  openCreateWorkspace: () => void
  /** Ouvre le formulaire de création de carte, éventuellement dans un espace donné. */
  openCreateCard: (workspaceId?: string) => void
  /** Ouvre la page d'un espace. Inactif (avec message) en mode démonstration. */
  openWorkspace: (workspaceId: string) => void
  /** Ouvre la page d'une carte. Inactif (avec message) en mode démonstration. */
  openCard: (cardId: string) => void
  /** Ouvre la confirmation de suppression d'un espace. Inactif (avec message) en mode démonstration. */
  requestDeleteWorkspace: (workspace: Workspace) => void
}

export const ShellContext = createContext<ShellContextValue | null>(null)

export function useShell(): ShellContextValue {
  const context = useContext(ShellContext)
  if (!context) {
    throw new Error('useShell doit être utilisé à l’intérieur de <AppShell>.')
  }
  return context
}