import { useAsyncAction } from '../../hooks/useAsyncAction'
import { useChildCards } from '../../hooks/useCards'
import { useCardRelations } from '../../hooks/useRelations'
import { deleteCard } from '../../services/database'
import type { CardRecord } from '../../types/models'
import { ConfirmDialog } from '../common/ConfirmDialog'

interface DeleteCardDialogProps {
  card: CardRecord
  open: boolean
  onClose: () => void
  onDeleted: () => void
}

/**
 * Confirmation de suppression d'une carte. La suppression elle-même (relations, enfants)
 * est entièrement gérée par `deleteCard` : ici, on ne fait qu'informer.
 */
export function DeleteCardDialog({ card, open, onClose, onDeleted }: DeleteCardDialogProps) {
  const relations = useCardRelations(card.id)
  const children = useChildCards(card.id)
  const { run, isPending, error, clearError } = useAsyncAction(() => deleteCard(card.id))

  const relationCount = relations.data?.length
  const childCount = children.data?.length

  const handleConfirm = async () => {
    const result = await run()
    if (result.ok) onDeleted()
  }

  const handleCancel = () => {
    clearError()
    onClose()
  }

  return (
    <ConfirmDialog
      open={open}
      title="Supprimer cette carte ?"
      description={`Vous allez supprimer la carte « ${card.title} ».`}
      confirmLabel="Supprimer la carte"
      pendingLabel="Suppression…"
      tone="danger"
      isPending={isPending}
      error={error}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
    >
      <ul className="list-disc space-y-1 pl-5">
        {relationCount !== undefined && (
          <li>
            {relationCount === 0
              ? 'Aucune relation ne sera supprimée.'
              : relationCount === 1
                ? '1 relation avec une autre carte sera supprimée.'
                : `${relationCount} relations avec d’autres cartes seront supprimées.`}
          </li>
        )}
        {childCount !== undefined && childCount > 0 && (
          <li>
            {childCount === 1
              ? '1 sous-carte sera conservée et remontée d’un niveau.'
              : `${childCount} sous-cartes seront conservées et remontées d’un niveau.`}
          </li>
        )}
        <li>Cette action est définitive.</li>
      </ul>
    </ConfirmDialog>
  )
}