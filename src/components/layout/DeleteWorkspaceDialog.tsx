import { useState } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { useWorkspaceDeletionImpact } from '../../hooks/useWorkspaces'
import { deleteWorkspace } from '../../services/database'
import type { Workspace } from '../../types'
import { describeError } from '../../utils/describeError'
import { ConfirmDialog } from '../common/ConfirmDialog'

interface DeleteWorkspaceDialogProps {
  /** Espace à supprimer ; la fenêtre est ouverte tant qu'il est renseigné. */
  workspace: Workspace | null
  onClose: () => void
  onDeleted: (workspace: Workspace) => void
}

/**
 * Confirmation de suppression d'un espace. La suppression elle-même (cartes, relations, images,
 * transaction unique) est entièrement assurée par `deleteWorkspace` : ici, on informe et on confirme.
 */
export function DeleteWorkspaceDialog({ workspace, onClose, onDeleted }: DeleteWorkspaceDialogProps) {
  const impact = useWorkspaceDeletionImpact(workspace?.id)
  const [acknowledged, setAcknowledged] = useState(false)
  const { run, isPending, error, clearError } = useAsyncAction(
    (id: string, deleteCards: boolean) => deleteWorkspace(id, { deleteCards }),
  )

  const counts = impact.data
  const hasCards = counts !== undefined && counts.cardCount > 0
  // Pour un espace non vide, la case doit être cochée ; tant que le décompte n'est pas connu, rien n'est confirmable.
  const confirmDisabled = counts === undefined || (hasCards && !acknowledged)

  const handleConfirm = async () => {
    if (!workspace || !counts) return
    // `deleteCards` n'est transmis que si le décompte affiché contenait des cartes : si une carte est
    // arrivée entre-temps dans un espace affiché comme vide, le service refuse (WORKSPACE_NOT_EMPTY).
    const result = await run(workspace.id, counts.cardCount > 0)
    if (result.ok) {
      setAcknowledged(false)
      onDeleted(workspace)
    }
  }

  const handleCancel = () => {
    setAcknowledged(false)
    clearError()
    onClose()
  }

  const cardCount = counts?.cardCount ?? 0
  const relationCount = counts?.relationCount ?? 0

  return (
    <ConfirmDialog
      open={workspace !== null}
      title="Supprimer cet espace ?"
      description={workspace ? `Vous allez supprimer l’espace « ${workspace.name} ».` : undefined}
      confirmLabel="Supprimer l’espace"
      pendingLabel="Suppression…"
      tone="danger"
      isPending={isPending}
      confirmDisabled={confirmDisabled}
      error={error}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
    >
      {impact.error ? (
        <p role="alert" className="text-tone-rose">
          Impossible de calculer ce qui serait supprimé. {describeError(impact.error)}
        </p>
      ) : counts === undefined ? (
        <p role="status">Calcul de ce qui sera supprimé…</p>
      ) : (
        <>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              {cardCount === 0
                ? 'Cet espace ne contient aucune carte.'
                : cardCount === 1
                  ? '1 carte de cet espace sera supprimée, avec son contenu et les images qui ne servent qu’à elle.'
                  : `${cardCount} cartes de cet espace seront supprimées, avec leur contenu et les images qui ne servent qu’à elles.`}
            </li>
            {cardCount > 0 && (
              <li>
                {relationCount === 0
                  ? 'Aucune relation ne sera supprimée.'
                  : relationCount === 1
                    ? '1 relation touchant ces cartes sera supprimée, y compris si elle les relie à des cartes d’autres espaces, qui sont conservées.'
                    : `${relationCount} relations touchant ces cartes seront supprimées, y compris celles qui les relient à des cartes d’autres espaces, qui sont conservées.`}
              </li>
            )}
            <li>Cette action est définitive.</li>
          </ul>
          {hasCards && (
            <>
              <p>
                Pour en garder une copie, annulez et utilisez d’abord « Exporter mes données » dans
                les Paramètres.
              </p>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-raised/50 p-3 text-ink">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  disabled={isPending}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-gold"
                />
                <span>
                  Je comprends que cet espace et son contenu seront définitivement supprimés.
                </span>
              </label>
            </>
          )}
        </>
      )}
    </ConfirmDialog>
  )
}
