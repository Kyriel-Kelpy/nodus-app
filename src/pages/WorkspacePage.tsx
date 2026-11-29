import { AlertTriangle, Compass, FilePlus, Import, Plus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { CardCollection } from '../components/cards/CardCollection'
import { Button } from '../components/common/Button'
import { EmptyState } from '../components/common/EmptyState'
import { LoadingState } from '../components/common/LoadingState'
import { ViewToggle } from '../components/common/ViewToggle'
import { ExportActions } from '../components/common/ExportActions'
import { ShareImportDialog } from '../components/common/ShareImportDialog'
import { useState } from 'react'
import { useCardViewMode } from '../hooks/useCardViewMode'
import { useWorkspaceCards } from '../hooks/useCards'
import { useShell } from '../hooks/useShell'
import { useWorkspace } from '../hooks/useWorkspaces'
import { buttonClasses } from '../utils/buttonClasses'
import { describeError } from '../utils/describeError'
import { pluralize } from '../utils/pluralize'
import { workspaceToneClasses } from '../utils/workspaceTone'

export default function WorkspacePage() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const workspace = useWorkspace(workspaceId)
  const cards = useWorkspaceCards(workspaceId)
  const [viewMode, setViewMode] = useCardViewMode()
  const { openCreateCard } = useShell()
  const [importOpen, setImportOpen] = useState(false)

  if (workspace.isLoading || cards.isLoading) {
    return <LoadingState label="Chargement de l’espace…" />
  }

  const error = workspace.error ?? cards.error
  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Impossible de charger l’espace"
        description={describeError(error)}
        action={
          <Link to="/espaces" className={buttonClasses('secondary', 'md')}>
            Retour aux espaces
          </Link>
        }
      />
    )
  }

  const record = workspace.data
  if (!record) {
    return (
      <EmptyState
        icon={Compass}
        title="Espace introuvable"
        description="Cet espace n’existe pas ou n’existe plus."
        action={
          <Link to="/espaces" className={buttonClasses('secondary', 'md')}>
            Retour aux espaces
          </Link>
        }
      />
    )
  }

  const list = cards.data ?? []

  return (
    <>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 items-start gap-4">
          <span
            aria-hidden="true"
            className={`grid size-12 shrink-0 place-items-center rounded-xl font-display text-xl ${workspaceToneClasses[record.color]}`}
          >
            {record.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="break-words font-display text-3xl text-ink sm:text-4xl">
              {record.name}
            </h1>
            {record.description && (
              <p className="mt-2 max-w-xl break-words text-muted">{record.description}</p>
            )}
            <p className="mt-2 text-sm text-faint">{pluralize(list.length, 'carte')}</p>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
          <ExportActions workspaceId={record.id} />
          <Button variant="secondary" onClick={() => setImportOpen(true)} icon={<Import size={16} aria-hidden="true" />}>Importer</Button>
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <Button onClick={() => openCreateCard(record.id)} icon={<Plus size={18} aria-hidden="true" />}>
            Nouvelle carte
          </Button>
        </div>
      </div>

      <ShareImportDialog open={importOpen} onClose={() => setImportOpen(false)} initialWorkspaceId={record.id} />

      {list.length === 0 ? (
        <EmptyState
          icon={FilePlus}
          title="Aucune carte dans cet espace"
          description="Créez la première carte pour commencer à remplir cet espace."
          action={
            <Button onClick={() => openCreateCard(record.id)} icon={<Plus size={16} aria-hidden="true" />}>
              Créer une carte
            </Button>
          }
        />
      ) : (
        <CardCollection cards={list} mode={viewMode} />
      )}
    </>
  )
}