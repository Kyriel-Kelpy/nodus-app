import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { ShellContext } from '../../hooks/useShell'
import type { ShellContextValue } from '../../hooks/useShell'
import { useShellData } from '../../hooks/useShellData'
import { pruneOrphanImages } from '../../services/database'
import { requestPersistentStorage } from '../../services/storage/persistence'
import type { Workspace } from '../../types'
import type { WorkspaceRecord } from '../../types/models'
import { DEMO_MODE_MESSAGES } from '../../utils/demoMessages'
import { requestNavigation } from '../../utils/guardedNavigation'
import { LoadingState } from '../common/LoadingState'
import { DataErrorNotice } from './DataErrorNotice'
import { DeleteWorkspaceDialog } from './DeleteWorkspaceDialog'
import { Sidebar } from './Sidebar'
import { Toast } from './Toast'
import { PWAStatus } from '../common/PWAStatus'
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
  // Hébergée ici (et non dans la tuile) : la tuile disparaît dès que l'espace est supprimé.
  const [workspaceToDelete, setWorkspaceToDelete] = useState<Workspace | null>(null)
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

  const requestDeleteWorkspace = useCallback(
    (workspace: Workspace) => {
      if (demoEnabled) {
        notify(DEMO_MODE_MESSAGES.remove)
        return
      }
      setWorkspaceToDelete(workspace)
    },
    [demoEnabled, notify],
  )

  const handleWorkspaceDeleted = useCallback(
    (workspace: Workspace) => {
      setWorkspaceToDelete(null)
      notify(`L’espace « ${workspace.name} » a été supprimé.`)
    },
    [notify],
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

  // Maintenance silencieuse : retire les images importées puis jamais enregistrées (délai de grâce de 24 h).
  useEffect(() => {
    void pruneOrphanImages().catch(() => undefined)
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

  // Tiroir mobile : le focus entre dans le menu à l'ouverture et revient au bouton à la fermeture.
  useEffect(() => {
    if (!mobileOpen) return
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.getElementById('sidebar')?.querySelector<HTMLElement>('button')?.focus()
    return () => previouslyFocused?.focus()
  }, [mobileOpen])

  // Si la fenêtre passe en mode ordinateur, le tiroir n'a plus lieu d'être ouvert.
  useEffect(() => {
    if (!mobileOpen) return
    const query = window.matchMedia('(min-width: 1024px)')
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false)
    }
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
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
      requestDeleteWorkspace,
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
      requestDeleteWorkspace,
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

        <div className="flex min-w-0 flex-1 flex-col" inert={mobileOpen}>
          <Topbar onOpenMenu={() => setMobileOpen(true)} menuOpen={mobileOpen} />
          <main id="contenu" aria-busy={data.isLoading} className="flex-1 overflow-y-auto">
            <div className="nodus-page-enter mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
              {data.error && <DataErrorNotice message={data.error} />}
              {/* On attend la première lecture pour ne pas afficher un faux état vide. */}
              {data.isLoading ? <LoadingState label="Chargement de vos données…" /> : <Outlet />}
            </div>
          </main>
        </div>
      </div>

      <WorkspaceFormDialog
        open={workspaceDialogOpen}
        onClose={() => setWorkspaceDialogOpen(false)}
        onCreated={handleWorkspaceCreated}
      />
      <DeleteWorkspaceDialog
        workspace={workspaceToDelete}
        onClose={() => setWorkspaceToDelete(null)}
        onDeleted={handleWorkspaceDeleted}
      />
      <Toast message={toast?.message ?? null} onDismiss={dismissToast} />
      <PWAStatus />
    </ShellContext.Provider>
  )
}