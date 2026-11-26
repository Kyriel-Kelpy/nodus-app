import { FolderPlus, Layers } from 'lucide-react'
import { Button } from '../components/common/Button'
import { EmptyState } from '../components/common/EmptyState'
import { PageHeader } from '../components/common/PageHeader'
import { WorkspaceTile } from '../components/common/WorkspaceTile'
import { useShell } from '../hooks/useShell'
import { COMING_SOON } from '../utils/comingSoon'

export default function SpacesPage() {
  const { workspaces, notify } = useShell()
  const createWorkspace = () => notify(COMING_SOON.workspace)

  return (
    <>
      <PageHeader
        title="Espaces"
        description="Tous vos espaces de travail, au même endroit."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={createWorkspace}
            icon={<FolderPlus size={16} aria-hidden="true" />}
          >
            Nouvel espace
          </Button>
        }
      />

      {workspaces.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Aucun espace pour le moment"
          description="Créez un espace pour regrouper vos cartes par projet, sujet ou univers."
          action={
            <Button onClick={createWorkspace} icon={<FolderPlus size={16} aria-hidden="true" />}>
              Créer un espace
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {workspaces.map((workspace) => (
            <WorkspaceTile
              key={workspace.id}
              workspace={workspace}
              onOpen={() => notify(COMING_SOON.openWorkspace)}
            />
          ))}
        </div>
      )}
    </>
  )
}