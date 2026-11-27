import { ChevronDown, FilePlus, FolderPlus, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useMatch } from 'react-router-dom'
import { useDismissable } from '../../hooks/useDismissable'
import { useShell } from '../../hooks/useShell'
import { Button } from '../common/Button'

export function CreateMenu() {
  const { openCreateCard, openCreateWorkspace } = useShell()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const containerRef = useDismissable<HTMLDivElement>(open, close)

  // Sur la page d'un espace, « Nouvelle carte » présélectionne cet espace.
  const currentWorkspaceId = useMatch('/espaces/:workspaceId')?.params.workspaceId

  return (
    <div ref={containerRef} className="relative">
      <Button
        size="sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        icon={<Plus size={16} aria-hidden="true" />}
        className="px-2.5 sm:px-3"
      >
        <span className="hidden sm:inline">Créer</span>
        <span className="sr-only sm:hidden">Créer</span>
        <ChevronDown size={14} className="hidden sm:block" aria-hidden="true" />
      </Button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-line bg-raised p-1.5 shadow-xl shadow-black/30"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close()
              openCreateCard(currentWorkspaceId)
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-overlay"
          >
            <FilePlus size={16} className="text-gold" aria-hidden="true" />
            Nouvelle carte
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close()
              openCreateWorkspace()
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-overlay"
          >
            <FolderPlus size={16} className="text-gold" aria-hidden="true" />
            Nouvel espace
          </button>
        </div>
      )}
    </div>
  )
}