import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { ShellContext } from '../../hooks/useShell'
import type { ShellContextValue } from '../../hooks/useShell'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { demoFavoriteCards, demoRecentCards, demoWorkspaces } from '../../mocks/demoData'
import type { CardSummary, Workspace } from '../../types'
import { Sidebar } from './Sidebar'
import { Toast } from './Toast'
import { Topbar } from './Topbar'

// Données réelles : vides tant que le stockage (Dexie) n'est pas branché.
const NO_WORKSPACES: Workspace[] = []
const NO_CARDS: CardSummary[] = []

interface ToastState {
  id: number
  message: string
}

export function AppShell() {
  const [collapsed, setCollapsed] = useLocalStorage<boolean>('nodus:sidebar-collapsed', false)
  const [demoEnabled, setDemoEnabled] = useLocalStorage<boolean>('nodus:demo-data', false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)

  const closeMobile = useCallback(() => setMobileOpen(false), [])
  const dismissToast = useCallback(() => setToast(null), [])
  const notify = useCallback((message: string) => {
    setToast({ id: Date.now(), message })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!mobileOpen) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [mobileOpen])

  const value = useMemo<ShellContextValue>(
    () => ({
      workspaces: demoEnabled ? demoWorkspaces : NO_WORKSPACES,
      recentCards: demoEnabled ? demoRecentCards : NO_CARDS,
      favoriteCards: demoEnabled ? demoFavoriteCards : NO_CARDS,
      demoEnabled,
      setDemoEnabled,
      notify,
    }),
    [demoEnabled, setDemoEnabled, notify],
  )

  return (
    <ShellContext.Provider value={value}>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-gold focus:px-4 focus:py-2 focus:text-gold-ink"
      >
        Aller au contenu
      </a>

      <div className="flex h-dvh overflow-hidden bg-canvas text-ink">
        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onToggleCollapsed={() => setCollapsed(!collapsed)}
          onCloseMobile={closeMobile}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onOpenMenu={() => setMobileOpen(true)} />
          <main id="contenu" className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      <Toast message={toast?.message ?? null} onDismiss={dismissToast} />
    </ShellContext.Provider>
  )
}