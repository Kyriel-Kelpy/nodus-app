import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { ShellContext } from '../../hooks/useShell'
import type { ShellContextValue } from '../../hooks/useShell'
import { useShellData } from '../../hooks/useShellData'
import { requestPersistentStorage } from '../../services/storage/persistence'
import type { WorkspaceRecord } from '../../types/models'
import { DEMO_MODE_MESSAGES } from '../../utils/demoMessages'
import { requestNavigation } from '../../utils/guardedNavigation'
import { DataErrorNotice } from './DataErrorNotice'
import { Sidebar } from './Sidebar'
import { Toast } from './Toast'
import { Topbar } from './Topbar'
import { WorkspaceFormDialog } from './WorkspaceFormDialog'

interface ToastState {
  id: number
  message: string
}

export function AppShell() {
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useLocalStorage<boolean>('nodus:sidebar-collapsed', false)
  const [demoEnabled, setDemoEnabled] = useLocalStorage<boolean>('nodus:demo-data', false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [workspaceDialogOpen, setWorkspaceDialogOpen] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)

  const data = useShellData(demoEnabled)

  const closeMobile = useCallback(() => setMobileOpen(false), [])
  const dismissToast = useCallback(() => setToast(null), [])
  const notify = useCallback((message: string) => {
    setToast({ id: Date.now(), message })
  }, [])

  // Navigation qui respecte la confirmation d'un formulaire modifié (UnsavedChangesGuard).
  const go = useCallback((to: string) => requestNavigation(to, navigate), [navigate])

  // En mode démonstration (lecture seule), ces actions n'agissent pas sur la base : elles expliquent pourquoi.
  const openCreateWorkspace = useCallback(() => {
    if (demoEnabled) {
      notify(DEMO_MODE_MESSAGES.create)
      return
    }
    setWorkspaceDialogOpen(true)
  }, [demoEnabled, notify])

  const openCreateCard = useCallback(
    (workspaceId?: string) => {
      if (demoEnabled) {
        notify(DEMO_MODE_MESSAGES.create)
        return
      }
      go(
        workspaceId
          ? `/cartes/nouvelle?espace=${encodeURIComponent(workspaceId)}`
          : '/cartes/nouvelle',
      )
    },
    [demoEnabled, notify, go],
  )

  const openWorkspace = useCallback(
    (workspaceId: string) => {
      if (demoEnabled) {
        notify(DEMO_MODE_MESSAGES.open)
        return
      }
      go(`/espaces/${encodeURIComponent(workspaceId)}`)
    },
    [demoEnabled, notify, go],
  )

  const openCard = useCallback(
    (cardId: string) => {
      if (demoEnabled) {
        notify(DEMO_MODE_MESSAGES.open)
        return
      }
      go(`/cartes/${encodeURIComponent(cardId)}`)
    },
    [demoEnabled, notify, go],
  )

  const handleWorkspaceCreated = useCallback(
    (workspace: WorkspaceRecord) => {
      setWorkspaceDialogOpen(false)
      go(`/espaces/${encodeURIComponent(workspace.id)}`)
    },
    [go],
  )

  useEffect(() => {
    void requestPersistentStorage()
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
      workspaces: data.workspaces,
      recentCards: data.recentCards,
      favoriteCards: data.favoriteCards,
      isLoading: data.isLoading,
      dataError: data.error,
      demoEnabled,
      setDemoEnabled,
      notify,
      openCreateWorkspace,
      openCreateCard,
      openWorkspace,
      openCard,
    }),
    [
      data,
      demoEnabled,
      setDemoEnabled,
      notify,
      openCreateWorkspace,
      openCreateCard,
      openWorkspace,
      openCard,
    ],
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
          <main id="contenu" aria-busy={data.isLoading} className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
              {data.error && <DataErrorNotice message={data.error} />}
              {/* On attend la première lecture pour ne pas afficher un faux état vide. */}
              {data.isLoading ? null : <Outlet />}
            </div>
          </main>
        </div>
      </div>

      <WorkspaceFormDialog
        open={workspaceDialogOpen}
        onClose={() => setWorkspaceDialogOpen(false)}
        onCreated={handleWorkspaceCreated}
      />
      <Toast message={toast?.message ?? null} onDismiss={dismissToast} />
    </ShellContext.Provider>
  )
}