import { createContext, useContext } from 'react'
import type { CardSummary, Workspace } from '../types'

export interface ShellContextValue {
  workspaces: Workspace[]
  recentCards: CardSummary[]
  favoriteCards: CardSummary[]
  demoEnabled: boolean
  setDemoEnabled: (enabled: boolean) => void
  notify: (message: string) => void
}

export const ShellContext = createContext<ShellContextValue | null>(null)

export function useShell(): ShellContextValue {
  const context = useContext(ShellContext)
  if (!context) {
    throw new Error('useShell doit être utilisé à l’intérieur de <AppShell>.')
  }
  return context
}