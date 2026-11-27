import { ChevronRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useCard } from '../../hooks/useCards'
import { useWorkspace } from '../../hooks/useWorkspaces'
import { buildBreadcrumbs, getRouteIds } from '../../utils/breadcrumbs'
import type { BreadcrumbNames } from '../../utils/breadcrumbs'

export function Breadcrumbs({ className = '' }: { className?: string }) {
  const { pathname } = useLocation()
  const ids = getRouteIds(pathname)

  const card = useCard(ids.cardId)
  const workspace = useWorkspace(ids.workspaceId ?? card.data?.workspaceId)

  const names: BreadcrumbNames = {
    workspace: workspace.data ? { id: workspace.data.id, name: workspace.data.name } : undefined,
    workspaceLabel:
      ids.workspaceId && !workspace.isLoading && !workspace.data ? 'Espace introuvable' : undefined,
    cardLabel: card.data
      ? card.data.title
      : ids.cardId && !card.isLoading
        ? 'Carte introuvable'
        : undefined,
  }
  const items = buildBreadcrumbs(pathname, names)

  return (
    <nav aria-label="Fil d’Ariane" className={className}>
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li
              key={`${item.label}-${index}`}
              className={`items-center gap-1.5 ${isLast ? 'flex min-w-0' : 'hidden sm:flex'}`}
            >
              {item.to ? (
                <Link to={item.to} className="text-muted transition-colors hover:text-ink">
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="truncate text-ink">
                  {item.label}
                </span>
              )}
              {!isLast && <ChevronRight size={14} className="text-faint" aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}