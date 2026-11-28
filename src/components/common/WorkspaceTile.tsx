import type { Workspace } from '../../types'
import { formatRelativeTime } from '../../utils/formatRelativeTime'
import { pluralize } from '../../utils/pluralize'
import { workspaceToneClasses } from '../../utils/workspaceTone'

interface WorkspaceTileProps {
  workspace: Workspace
  onOpen: (workspace: Workspace) => void
}

export function WorkspaceTile({ workspace, onOpen }: WorkspaceTileProps) {
  return (
    <button
      type="button"
      onClick={() => onOpen(workspace)}
      className="flex h-full flex-col rounded-xl border border-line bg-surface p-5 text-left transition-colors hover:border-gold/50 hover:bg-raised"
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
        {pluralize(workspace.cardCount, 'carte')} · modifié {formatRelativeTime(workspace.updatedAt)}
      </span>
    </button>
  )
}