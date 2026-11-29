import { Cloud, Home, Layers, Network, PanelLeftClose, PanelLeftOpen, Plus, Settings, Star, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useShell } from '../../hooks/useShell'
import type { Workspace } from '../../types'
import { workspaceToneClasses } from '../../utils/workspaceTone'
import { IconButton } from '../common/IconButton'
import { Logo } from '../common/Logo'

interface NavEntry {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const MAIN_NAV: NavEntry[] = [
  { to: '/', label: 'Accueil', icon: Home, end: true },
  // « end » : sur la page d'un espace, seul cet espace est mis en évidence dans la liste.
  { to: '/espaces', label: 'Espaces', icon: Layers, end: true },
  { to: '/favoris', label: 'Favoris', icon: Star },
  { to: '/graphe', label: 'Graphe', icon: Network },
  { to: '/cloud', label: 'NODUS Cloud', icon: Cloud },
]

interface SidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggleCollapsed: () => void
  onCloseMobile: () => void
}

export function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapsed,
  onCloseMobile,
}: SidebarProps) {
  const { workspaces, demoEnabled, openCreateWorkspace, openWorkspace } = useShell()

  // Ces classes ne s'appliquent qu'à partir de lg : sur mobile, le tiroir reste complet.
  const labelClass = collapsed ? 'lg:sr-only' : ''
  const itemLayout = collapsed ? 'lg:justify-center lg:px-0' : ''
  const itemClasses = (isActive: boolean) =>
    `relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${itemLayout} ${
      isActive ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink'
    }`
  const workspaceItemClasses = (isActive: boolean) =>
    `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${itemLayout} ${
      isActive ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink'
    }`

  const createWorkspace = () => {
    openCreateWorkspace()
    onCloseMobile()
  }

  const workspaceContent = (workspace: Workspace) => (
    <>
      <span
        aria-hidden="true"
        className={`grid size-7 shrink-0 place-items-center rounded-md font-display text-sm ${workspaceToneClasses[workspace.tone]}`}
      >
        {workspace.name.charAt(0).toUpperCase()}
      </span>
      <span className={`truncate ${labelClass}`}>{workspace.name}</span>
    </>
  )

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        id="sidebar"
        aria-label="Navigation principale"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r border-line bg-surface transition-[transform,width] duration-200 lg:static lg:z-auto lg:max-w-none lg:translate-x-0 lg:visible ${
          mobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'
        } ${collapsed ? 'lg:w-[4.75rem]' : 'lg:w-72'}`}
      >
        {/* En-tête */}
        <div
          className={`flex h-16 shrink-0 items-center justify-between border-b border-line px-5 ${
            collapsed ? 'lg:justify-center lg:px-0' : ''
          }`}
        >
          <Link to="/" onClick={onCloseMobile} aria-label="NODUS — Accueil">
            <Logo compact={collapsed} />
          </Link>
          <IconButton label="Fermer le menu" onClick={onCloseMobile} className="lg:hidden">
            <X size={18} aria-hidden="true" />
          </IconButton>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-5">
          <ul className="space-y-0.5">
            {MAIN_NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onCloseMobile}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) => itemClasses(isActive)}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-gold"
                        />
                      )}
                      <Icon
                        size={18}
                        className={`shrink-0 ${isActive ? 'text-gold' : ''}`}
                        aria-hidden="true"
                      />
                      <span className={labelClass}>{label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Espaces de travail */}
          <div className="mt-8">
            <div
              className={`mb-2 flex items-center justify-between px-3 ${
                collapsed ? 'lg:hidden' : ''
              }`}
            >
              <h2 className="text-[11px] font-medium uppercase tracking-[0.2em] text-faint">
                Espaces de travail
              </h2>
              {workspaces.length > 0 && (
                <IconButton label="Créer un espace" size="sm" onClick={createWorkspace}>
                  <Plus size={16} aria-hidden="true" />
                </IconButton>
              )}
            </div>
            {collapsed && <div className="mx-3 mb-3 hidden border-t border-line lg:block" />}

            {workspaces.length === 0 ? (
              <div>
                <button
                  type="button"
                  onClick={createWorkspace}
                  title={collapsed ? 'Créer un espace' : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg border border-dashed border-line px-3 py-2.5 text-sm text-muted transition-colors hover:border-gold/60 hover:text-gold ${itemLayout}`}
                >
                  <Plus size={18} className="shrink-0" aria-hidden="true" />
                  <span className={labelClass}>Créer un espace</span>
                </button>
                <p
                  className={`mt-3 px-3 text-xs leading-relaxed text-faint ${
                    collapsed ? 'lg:hidden' : ''
                  }`}
                >
                  Aucun espace pour le moment.
                </p>
              </div>
            ) : (
              <ul className="space-y-0.5">
                {workspaces.map((workspace) => (
                  <li key={workspace.id}>
                    {demoEnabled ? (
                      // Démonstration : pas de vraie page à ouvrir, le clic explique pourquoi.
                      <button
                        type="button"
                        onClick={() => {
                          openWorkspace(workspace.id)
                          onCloseMobile()
                        }}
                        title={collapsed ? workspace.name : undefined}
                        className={workspaceItemClasses(false)}
                      >
                        {workspaceContent(workspace)}
                      </button>
                    ) : (
                      <NavLink
                        to={`/espaces/${encodeURIComponent(workspace.id)}`}
                        onClick={onCloseMobile}
                        title={collapsed ? workspace.name : undefined}
                        className={({ isActive }) => workspaceItemClasses(isActive)}
                      >
                        {workspaceContent(workspace)}
                      </NavLink>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </nav>

        {/* Pied : paramètres + réduction */}
        <div className="shrink-0 space-y-0.5 border-t border-line px-3 py-3">
          <NavLink
            to="/parametres"
            onClick={onCloseMobile}
            title={collapsed ? 'Paramètres' : undefined}
            className={({ isActive }) => itemClasses(isActive)}
          >
            {({ isActive }) => (
              <>
                <Settings
                  size={18}
                  className={`shrink-0 ${isActive ? 'text-gold' : ''}`}
                  aria-hidden="true"
                />
                <span className={labelClass}>Paramètres</span>
              </>
            )}
          </NavLink>

          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            title={collapsed ? 'Déployer le menu' : 'Réduire le menu'}
            className={`hidden w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted transition-colors hover:bg-raised/60 hover:text-ink lg:flex ${itemLayout}`}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} className="shrink-0" aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} className="shrink-0" aria-hidden="true" />
            )}
            <span className={labelClass}>{collapsed ? 'Déployer le menu' : 'Réduire le menu'}</span>
          </button>
        </div>
      </aside>
    </>
  )
}