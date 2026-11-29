import { MoreHorizontal, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDismissable } from '../../hooks/useDismissable'
import type { Workspace } from '../../types'
import { formatRelativeTime } from '../../utils/formatRelativeTime'
import { pluralize } from '../../utils/pluralize'
import { workspaceToneClasses } from '../../utils/workspaceTone'

interface WorkspaceTileProps {
  workspace: Workspace
  onOpen: (workspace: Workspace) => void
  /** Si renseigné, la tuile propose un menu d'actions avec la suppression de l'espace. */
  onRequestDelete?: (workspace: Workspace) => void
}

export function WorkspaceTile({ workspace, onOpen, onRequestDelete }: WorkspaceTileProps) {
  return (
    <div className="relative h-full">
      <button
        type="button"
        onClick={() => onOpen(workspace)}
        className="flex h-full w-full flex-col rounded-xl border border-line bg-surface p-5 text-left nodus-motion-card transition-colors hover:border-gold/50 hover:bg-raised"
      >
        <span
          aria-hidden="true"
          className={`grid size-10 place-items-center rounded-lg font-display text-lg ${workspaceToneClasses[workspace.tone]}`}
        >
          {workspace.name.charAt(0).toUpperCase()}
        </span>
        <span className="mt-4 break-words font-display text-lg text-ink">{workspace.name}</span>
        <span className="mt-1 line-clamp-2 break-words text-sm leading-relaxed text-muted">
          {workspace.description}
        </span>
        <span className="mt-auto pt-5 text-xs text-faint">
          {pluralize(workspace.cardCount, 'carte')} · modifié{' '}
          {formatRelativeTime(workspace.updatedAt)}
        </span>
      </button>

      {onRequestDelete && (
        <WorkspaceActionsMenu
          workspaceName={workspace.name}
          onDelete={() => onRequestDelete(workspace)}
        />
      )}
    </div>
  )
}

interface WorkspaceActionsMenuProps {
  workspaceName: string
  onDelete: () => void
}

/** Menu « ⋯ » d'une tuile d'espace. Frère du bouton d'ouverture (jamais imbriqué dedans). */
function WorkspaceActionsMenu({ workspaceName, onDelete }: WorkspaceActionsMenuProps) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const containerRef = useDismissable<HTMLDivElement>(open, close)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const firstItemRef = useRef<HTMLButtonElement>(null)

  // Le clavier arrive directement sur l'action à l'ouverture du menu.
  useEffect(() => {
    if (open) firstItemRef.current?.focus()
  }, [open])

  const handleDelete = () => {
    // Le focus revient sur le déclencheur : c'est là que la fenêtre de confirmation le rendra à sa fermeture.
    triggerRef.current?.focus()
    close()
    onDelete()
  }

  return (
    <div ref={containerRef} className="absolute right-3 top-3">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Actions de l’espace ${workspaceName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid size-8 place-items-center rounded-lg text-faint transition-colors hover:bg-overlay hover:text-ink"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 nodus-menu-enter mt-1 w-56 rounded-xl border border-line bg-raised p-1.5 shadow-xl shadow-black/30"
        >
          <button
            ref={firstItemRef}
            type="button"
            role="menuitem"
            onClick={handleDelete}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-tone-rose transition-colors hover:bg-overlay"
          >
            <Trash2 size={16} aria-hidden="true" />
            Supprimer l’espace
          </button>
        </div>
      )}
    </div>
  )
}
